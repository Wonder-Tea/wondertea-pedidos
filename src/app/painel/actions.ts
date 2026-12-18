"use server";
import { z } from "zod";
import { discountAmount, quoteCart, shippingFor } from "@/lib/pricing";
import { adminClient } from "@/lib/supabase";
import { sendTelegram } from "@/lib/telegram";
import { orderDateISO } from "@/lib/orders";

const qtyMap = z.record(z.string(), z.number().int().min(0).max(500));
const fields = z.object({
  cart: z.object({ trios: qtyMap, box3: qtyMap, box6: qtyMap }),
  name: z.string().trim().min(3, "Informe o nome completo").max(120),
  phone: z.string().transform((s) => s.replace(/\D/g, "")).refine((s) => s.length >= 10 && s.length <= 13, "WhatsApp inválido"),
  cep: z.string().transform((s) => s.replace(/\D/g, "")).refine((s) => s.length === 8, "CEP inválido"),
  street: z.string().trim().min(2, "Informe a rua").max(160),
  number: z.string().trim().min(1, "Informe o número").max(20),
  complement: z.string().trim().max(80).optional(),
  district: z.string().trim().min(2, "Informe o bairro").max(80),
  city: z.string().trim().min(2, "Informe a cidade").max(80),
  uf: z.string().trim().length(2, "UF inválida"),
  notes: z.string().trim().max(500).optional(),
});
const schema = fields.extend({ orderId: z.string().uuid() });
const createSchema = fields.extend({ status: z.enum(["aguardando_pagamento", "pago", "entregue"]).optional(), orderDate: z.string().optional(), discount: z.object({ type: z.enum(["percent", "amount"]), value: z.number().min(0).max(100000) }).optional(), manualShipping: z.number().min(0).max(1000).optional(), pickup: z.boolean().optional(), customTotal: z.number().min(0).max(100000).optional() });

export type EditResult = { ok: true; total: number; shippingPending: boolean } | { ok: false; error: string };

/** Edita um pedido ainda não pago. Só equipe logada; preços sempre recalculados aqui no servidor. */
export async function editOrder(accessToken: string, input: unknown): Promise<EditResult> {
  const db = adminClient();
  const { data: auth } = await db.auth.getUser(accessToken);
  if (!auth?.user) return { ok: false, error: "Sessão expirada. Entre no painel de novo." };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const d = parsed.data;

  const { data: order } = await db.from("orders").select("id,status,discount,shipping,shipping_pending,city,uf,pickup").eq("id", d.orderId).single();
  if (!order) return { ok: false, error: "Pedido não encontrado." };
  if (order.status !== "aguardando_pagamento") return { ok: false, error: "Só é possível editar pedidos que ainda aguardam pagamento." };

  const quote = quoteCart(d.cart);
  if (!quote.ok) return { ok: false, error: quote.errors[0] };
  // Frete combinado à mão é mantido enquanto a cliente continuar numa região "a combinar".
  const keepManual = !order.shipping_pending && order.shipping != null && shippingFor(order.city, order.uf) === null;
  const shipping = order.pickup ? 0 : shippingFor(d.city, d.uf) ?? (keepManual ? Number(order.shipping) : null);
  const discount = Math.min(Number(order.discount ?? 0), quote.subtotal); // desconto dado na criação é mantido (limitado ao novo subtotal)
  const total = quote.subtotal - discount + (shipping ?? 0);

  // Guarda os itens atuais para desfazer se a troca falhar no meio.
  const { data: old } = await db.from("order_items").select("kind,ref_id,label,quantity,unit_price,total,produced").eq("order_id", d.orderId);
  const { error: delErr } = await db.from("order_items").delete().eq("order_id", d.orderId);
  if (delErr) return { ok: false, error: "Não foi possível salvar. Tente novamente." };
  const { error: insErr } = await db.from("order_items").insert(
    quote.lines.map((l) => ({ order_id: d.orderId, kind: l.kind, ref_id: l.refId, label: l.label, quantity: l.quantity, unit_price: l.unitPrice, total: l.total })),
  );
  if (insErr) {
    if (old?.length) await db.from("order_items").insert(old.map((o) => ({ ...o, order_id: d.orderId })));
    return { ok: false, error: "Não foi possível salvar os itens. O pedido foi mantido como estava." };
  }
  const { error: upErr } = await db.from("orders").update({
    customer_name: d.name, customer_phone: d.phone, cep: d.cep, street: d.street, address_number: d.number,
    complement: d.complement || null, district: d.district, city: d.city, uf: d.uf.toUpperCase(), notes: d.notes || null,
    subtotal: quote.subtotal, discount, shipping, shipping_pending: shipping === null, total,
  }).eq("id", d.orderId);
  if (upErr) return { ok: false, error: "Itens salvos, mas não foi possível atualizar os dados do pedido. Tente de novo." };
  return { ok: true, total, shippingPending: shipping === null };
}

export type CreateResult = { ok: true; number: number; total: number } | { ok: false; error: string };

/** Cria um pedido feito fora do site (ex.: combinado no WhatsApp). Só equipe logada; preços calculados aqui no servidor. */
export async function createStaffOrder(accessToken: string, input: unknown): Promise<CreateResult> {
  const db = adminClient();
  const { data: auth } = await db.auth.getUser(accessToken);
  if (!auth?.user) return { ok: false, error: "Sessão expirada. Entre no painel de novo." };
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const d = parsed.data;

  const quote = quoteCart(d.cart);
  if (!quote.ok) return { ok: false, error: quote.errors[0] === "Seu carrinho está vazio." ? "Adicione ao menos um item ao pedido." : quote.errors[0] };
  let shipping = d.pickup ? 0 : shippingFor(d.city, d.uf) ?? (d.manualShipping ?? null);
  let subtotal = quote.subtotal;
  let discount = discountAmount(quote.subtotal, d.discount);
  let total = subtotal - discount + (shipping ?? 0);
  if (d.customTotal !== undefined) { // valor livre (ex.: pedido antigo): vale o total informado, sem desconto
    total = Math.round(d.customTotal * 100) / 100;
    discount = 0;
    shipping = shipping ?? 0;
    subtotal = Math.max(0, Math.round((total - shipping) * 100) / 100);
  }

  const when = orderDateISO(d.orderDate);
  if (!when.ok) return { ok: false, error: when.error };
  const status = d.status ?? "aguardando_pagamento";
  const paidAt = status === "aguardando_pagamento" ? null : when.iso ?? new Date().toISOString();

  const { data: order, error } = await db.from("orders").insert({
    ...(when.iso ? { created_at: when.iso } : {}),
    customer_name: d.name, customer_phone: d.phone, cep: d.cep, street: d.street, address_number: d.number,
    complement: d.complement || null, district: d.district, city: d.city, uf: d.uf.toUpperCase(), notes: d.notes || null,
    subtotal, discount, shipping, shipping_pending: shipping === null, total, pickup: d.pickup === true,
    ...(paidAt ? { status, paid_at: paidAt } : {}),
  }).select("id,number").single();
  if (error || !order) return { ok: false, error: "Não foi possível criar o pedido. Tente novamente." };

  const { error: itemsErr } = await db.from("order_items").insert(
    quote.lines.map((l) => ({ order_id: order.id, kind: l.kind, ref_id: l.refId, label: l.label, quantity: l.quantity, unit_price: l.unitPrice, total: l.total, produced: status === "entregue" })),
  );
  if (itemsErr) {
    await db.from("orders").delete().eq("id", order.id);
    return { ok: false, error: "Não foi possível salvar os itens do pedido. Tente novamente." };
  }
  return { ok: true, number: order.number, total };
}

export type ShippingResult = { ok: true; total: number } | { ok: false; error: string };

/** Define o frete combinado (R$) de um pedido de região "a combinar" e recalcula o total. Só equipe logada. */
export async function setOrderShipping(accessToken: string, orderId: string, value: number): Promise<ShippingResult> {
  const db = adminClient();
  const { data: auth } = await db.auth.getUser(accessToken);
  if (!auth?.user) return { ok: false, error: "Sessão expirada. Entre no painel de novo." };
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return { ok: false, error: "Pedido inválido." };
  if (!Number.isFinite(value) || value < 0 || value > 1000) return { ok: false, error: "Informe um valor de frete entre R$ 0 e R$ 1.000." };
  const frete = Math.round(value * 100) / 100;

  const { data: order } = await db.from("orders").select("id,status,subtotal,discount,city,uf,pickup").eq("id", orderId).single();
  if (!order) return { ok: false, error: "Pedido não encontrado." };
  if (["entregue", "cancelado"].includes(order.status)) return { ok: false, error: "Este pedido já foi encerrado." };
  if (order.pickup) return { ok: false, error: "Este pedido é entrega em mãos (sem frete)." };
  if (shippingFor(order.city, order.uf) !== null) return { ok: false, error: "Em São Paulo capital o frete é fixo (R$ 17)." };

  const total = Number(order.subtotal) - Number(order.discount ?? 0) + frete;
  const { error } = await db.from("orders").update({ shipping: frete, shipping_pending: false, total }).eq("id", orderId);
  if (error) return { ok: false, error: "Não foi possível salvar o frete. Tente novamente." };
  return { ok: true, total };
}

/** Botão "Testar aviso" do painel: manda uma mensagem de teste ao grupo e devolve o motivo se falhar. Só equipe logada. */
export async function testTelegram(accessToken: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: auth } = await adminClient().auth.getUser(accessToken);
  if (!auth?.user) return { ok: false, error: "Sessão expirada. Entre no painel de novo." };
  return sendTelegram("✅ <b>Teste do aviso de pedidos</b>\nSe você está vendo esta mensagem, o Telegram está funcionando.");
}

const customerSchema = z.object({
  orderId: z.string().uuid(),
  name: z.string().trim().min(3, "Informe o nome completo").max(120),
  phone: z.string().transform((s) => s.replace(/\D/g, "")).refine((s) => s.length >= 10 && s.length <= 13, "WhatsApp inválido"),
  cep: z.string().transform((s) => s.replace(/\D/g, "")).refine((s) => s.length === 8, "CEP inválido"),
  street: z.string().trim().min(2, "Informe a rua").max(160),
  number: z.string().trim().min(1, "Informe o número").max(20),
  complement: z.string().trim().max(80).optional(),
  district: z.string().trim().min(2, "Informe o bairro").max(80),
  city: z.string().trim().min(2, "Informe a cidade").max(80),
  uf: z.string().trim().length(2, "UF inválida"),
});

export type CustomerResult = { ok: true; message?: string } | { ok: false; error: string };

/** Corrige nome, WhatsApp e endereço de UM pedido (qualquer situação). Só equipe logada. Mexe no frete só enquanto o pedido aguarda pagamento. */
export async function editCustomer(accessToken: string, input: unknown): Promise<CustomerResult> {
  const db = adminClient();
  const { data: auth } = await db.auth.getUser(accessToken);
  if (!auth?.user) return { ok: false, error: "Sessão expirada. Entre no painel de novo." };
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const d = parsed.data;

  const { data: o } = await db.from("orders").select("id,status,subtotal,discount,shipping,shipping_pending,city,uf,pickup").eq("id", d.orderId).single();
  if (!o) return { ok: false, error: "Pedido não encontrado." };

  const patch: Record<string, unknown> = {
    customer_name: d.name, customer_phone: d.phone, cep: d.cep, street: d.street, address_number: d.number,
    complement: d.complement || null, district: d.district, city: d.city, uf: d.uf.toUpperCase(),
  };
  let message: string | undefined;
  const wasSP = shippingFor(o.city, o.uf) !== null, isSP = shippingFor(d.city, d.uf) !== null;
  if (!o.pickup && wasSP !== isSP) {
    if (o.status === "aguardando_pagamento") {
      const keepManual = !o.shipping_pending && o.shipping != null && !wasSP;
      const shipping = isSP ? shippingFor(d.city, d.uf) : keepManual ? Number(o.shipping) : null;
      Object.assign(patch, { shipping, shipping_pending: shipping === null, total: Number(o.subtotal) - Number(o.discount ?? 0) + (shipping ?? 0) });
      message = shipping === null ? "Endereço salvo. Como a cidade mudou, o frete ficou a combinar." : `Endereço salvo. Frete ajustado para ${shipping === 17 ? "R$ 17" : "o valor combinado"}.`;
    } else if (!["entregue", "cancelado"].includes(o.status)) {
      message = isSP ? "Endereço salvo. O frete e o total não foram alterados; confira se precisa ajustar." : "Endereço salvo. O frete e o total não foram alterados. Agora dá para definir o frete combinado neste pedido.";
    }
  }
  const { error } = await db.from("orders").update(patch).eq("id", d.orderId);
  if (error) return { ok: false, error: "Não foi possível salvar. Tente novamente." };
  return { ok: true, message };
}
