"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyNewOrder } from "@/lib/telegram";
import { quoteCart, shippingFor } from "@/lib/pricing";
import { adminClient } from "@/lib/supabase";

const qtyMap = z.record(z.string(), z.number().int().min(0).max(500));

const schema = z.object({
  cart: z.object({ trios: qtyMap, box3: qtyMap, box6: qtyMap }),
  name: z.string().trim().min(3, "Informe seu nome completo").max(120),
  phone: z.string().transform((s) => s.replace(/\D/g, "")).refine((s) => s.length >= 10 && s.length <= 13, "WhatsApp inválido"),
  cep: z.string().transform((s) => s.replace(/\D/g, "")).refine((s) => s.length === 8, "CEP inválido"),
  street: z.string().trim().min(2).max(160),
  number: z.string().trim().min(1, "Informe o número").max(20),
  complement: z.string().trim().max(80).optional(),
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  uf: z.string().trim().length(2),
  notes: z.string().trim().max(500).optional(),
  pickup: z.boolean().optional(),
  sessionId: z.string().max(80).optional(),
});

export type SubmitResult = { error: string } | undefined;

export async function submitOrder(input: unknown): Promise<SubmitResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const d = parsed.data;

  // Preço sempre recalculado no servidor.
  const quote = quoteCart(d.cart);
  if (!quote.ok) return { error: quote.errors[0] };

  const pickup = d.pickup === true;
  const shipping = pickup ? 0 : shippingFor(d.city, d.uf);
  const total = quote.subtotal + (shipping ?? 0);

  const db = adminClient();
  const { data: order, error } = await db
    .from("orders")
    .insert({
      customer_name: d.name, customer_phone: d.phone, cep: d.cep, street: d.street,
      address_number: d.number, complement: d.complement || null, district: d.district,
      city: d.city, uf: d.uf.toUpperCase(), notes: d.notes || null,
      subtotal: quote.subtotal, shipping, shipping_pending: shipping === null, total, pickup,
    })
    .select("id,number")
    .single();
  if (error || !order) return { error: "Não foi possível registrar o pedido. Tente novamente." };

  const { error: itemsErr } = await db.from("order_items").insert(
    quote.lines.map((l) => ({ order_id: order.id, kind: l.kind, ref_id: l.refId, label: l.label, quantity: l.quantity, unit_price: l.unitPrice, total: l.total })),
  );
  if (itemsErr) {
    await db.from("orders").delete().eq("id", order.id);
    return { error: "Não foi possível registrar os itens do pedido. Tente novamente." };
  }

  if (d.sessionId) await db.from("funnel_events").upsert({ session_id: d.sessionId, event: "submitted" }, { onConflict: "session_id,event", ignoreDuplicates: true });

  after(() => notifyNewOrder({
    number: order.number, customerName: d.name, city: d.city, uf: d.uf, total, shippingPending: shipping === null, pickup,
    items: quote.lines.map((l) => ({ kind: l.kind, ref_id: l.refId, quantity: l.quantity, label: l.label })),
  }));

  redirect(`/pedido/${order.id}`);
}

const EVENTS = ["cover", "start", "step_1", "cart", "step_2", "step_3"] as const;

/** Contagem do funil: guarda apenas (visita anônima, etapa). */
export async function trackEvent(sessionId: string, event: string): Promise<void> {
  if (!/^[A-Za-z0-9-]{8,80}$/.test(sessionId) || !(EVENTS as readonly string[]).includes(event)) return;
  try {
    await adminClient().from("funnel_events").upsert({ session_id: sessionId, event }, { onConflict: "session_id,event", ignoreDuplicates: true });
  } catch { /* contagem é opcional */ }
}

export type OrderBrief = { number: number; status: string; total: number } | null;

/** Resumo mínimo de um pedido (nº, situação, total) para lembrar a cliente no mesmo aparelho. O id do pedido é o "segredo" de acesso. */
export async function orderBrief(id: string): Promise<OrderBrief> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const { data } = await adminClient().from("orders").select("number,status,total").eq("id", id).single();
    return data ? { number: data.number, status: data.status, total: Number(data.total) } : null;
  } catch { return null; }
}
