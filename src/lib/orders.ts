import { boxContents, shippingFor, trioShapes } from "./pricing";
import { PIX_ACCOUNT } from "./pix";
import { COLLECTIONS, FLAVOR_BY_ID, TRIO_BY_ID, trioShort } from "./catalog";

export type Status = "aguardando_pagamento" | "pago" | "em_producao" | "pronto" | "entregue" | "cancelado";
export type Item = { id: string; order_id: string; kind: "unit" | "box3" | "box6"; ref_id: string; label: string; quantity: number; unit_price: number; total: number; produced: boolean };
export type Order = {
  id: string; number: number; status: Status; customer_name: string; customer_phone: string;
  cep: string; street: string; address_number: string; complement: string | null; district: string; city: string; uf: string;
  notes: string | null; subtotal: number; discount?: number; pickup?: boolean; shipping: number | null; shipping_pending: boolean; total: number;
  paid_at: string | null; created_at: string; order_items: Item[];
};

export const STATUS_LABEL: Record<Status, string> = {
  aguardando_pagamento: "Aguardando pagamento", pago: "Pago", em_producao: "Em produção",
  pronto: "Pronto", entregue: "Entregue", cancelado: "Cancelado",
};
export const NEXT_ACTION: Partial<Record<Status, { to: Status; label: string }>> = {
  aguardando_pagamento: { to: "pago", label: "Confirmar pagamento" },
  pago: { to: "em_producao", label: "Iniciar produção" },
  em_producao: { to: "pronto", label: "Marcar pronto" },
  pronto: { to: "entregue", label: "Marcar entregue" },
};

export const brl = (n: number | string) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDate = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const addressLine = (o: Order) => `${o.street}, ${o.address_number}${o.complement ? ` — ${o.complement}` : ""} · ${o.district} · ${o.city}/${o.uf} · CEP ${o.cep}`;
export const waLink = (phone: string, text: string) => {
  const p = phone.replace(/\D/g, "");
  return `https://wa.me/${p.startsWith("55") ? p : "55" + p}?text=${encodeURIComponent(text)}`;
};

/** Composição de um item (caixa ou trio) em texto. `times` multiplica pela quantidade do item. */
export function itemDetail(i: Item, times = 1): string {
  if (i.kind === "unit") return trioShapes(i.ref_id).map((s) => `${times}× ${s}`).join(" · ");
  return boxContents(i.kind, i.ref_id).map((c) => `${c.quantity * times}× ${c.flavor.shape}`).join(" · ");
}

/** Converte os itens gravados de volta em carrinho. `unknown` lista itens que não existem mais no catálogo (pedidos antigos). */
export function orderToCart(items: Item[]) {
  const cart = { trios: {} as Record<string, number>, box3: {} as Record<string, number>, box6: {} as Record<string, number> };
  const unknown: string[] = [];
  for (const i of items) {
    if (i.kind === "unit") { if (TRIO_BY_ID.has(i.ref_id)) cart.trios[i.ref_id] = (cart.trios[i.ref_id] ?? 0) + i.quantity; else unknown.push(i.label); }
    else if (COLLECTIONS.some((c) => c.id === i.ref_id)) cart[i.kind][i.ref_id] = (cart[i.kind][i.ref_id] ?? 0) + i.quantity;
    else unknown.push(i.label);
  }
  return { cart, unknown };
}

/** Linhas curtas do pedido para a etiqueta (ex.: "1× Caixa de 6 Blossom", "2× Trio hibisco com rosas"). */
export function orderShortLines(items: Item[]): string[] {
  return items.map((i) => {
    if (i.kind === "unit") {
      const t = TRIO_BY_ID.get(i.ref_id);
      return `${i.quantity}× Trio ${t ? trioShort(t) : i.label}`;
    }
    const c = COLLECTIONS.find((x) => x.id === i.ref_id);
    return `${i.quantity}× Caixa de ${i.kind === "box3" ? 3 : 6} ${c ? c.name.replace(/^Wonder /, "") : i.label}`;
  });
}

/** Total de pedrinhas por sabor que ainda faltam produzir (itens não produzidos), expandindo as caixas. */
export function productionSummary(orders: Order[]) {
  const totals = new Map<string, { name: string; shape: string; qty: number; coll: string }>();
  const add = (flavorId: string, qty: number) => {
    const f = FLAVOR_BY_ID.get(flavorId);
    if (!f) return;
    const coll = COLLECTIONS.find((c) => c.flavors.some((x) => x.id === flavorId))?.name ?? "";
    const cur = totals.get(flavorId) ?? { name: f.name, shape: f.shape, qty: 0, coll };
    cur.qty += qty;
    totals.set(flavorId, cur);
  };
  for (const o of orders) {
    if (o.status !== "pago" && o.status !== "em_producao") continue;
    for (const i of o.order_items) {
      if (i.produced) continue;
      if (i.kind === "unit" && TRIO_BY_ID.has(i.ref_id)) {
        const t = TRIO_BY_ID.get(i.ref_id)!;
        t.shapes.forEach((shape, n) => {
          const key = `${t.id}:${n}`;
          const cur = totals.get(key) ?? { name: t.name, shape, qty: 0, coll: "Unitários (trio)" };
          cur.qty += i.quantity;
          totals.set(key, cur);
        });
      } else if (i.kind === "unit") add(i.ref_id, i.quantity);
      else for (const c of boxContents(i.kind, i.ref_id)) add(c.flavor.id, c.quantity * i.quantity);
    }
  }
  return [...totals.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.qty - a.qty || a.shape.localeCompare(b.shape));
}

/** Números que levam a uma ação da equipe. */
export function attentionCounts(orders: Order[]) {
  const c = { aguardando: 0, iniciar: 0, frete: 0, prontos: 0 };
  for (const o of orders) {
    if (o.status === "aguardando_pagamento") c.aguardando++;
    if (o.status === "pago") c.iniciar++;
    if (o.status === "pronto") c.prontos++;
    if (o.shipping_pending && ["pago", "em_producao", "pronto"].includes(o.status)) c.frete++;
  }
  return c;
}

export const isShippingToArrange = (o: Order) => o.shipping_pending && ["pago", "em_producao", "pronto"].includes(o.status);

export function greeting(now = new Date()) {
  const h = now.getHours();
  return `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, equipe! ☕`;
}

export function longDate(now = new Date()) {
  const s = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Semana corrente (segunda a domingo): pedidos pagos e valor pago por dia. Cancelados não entram. */
export function weekSummary(orders: Order[], now = new Date()) {
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start); end.setDate(end.getDate() + 7);
  const days = [0, 0, 0, 0, 0, 0, 0];
  let count = 0, total = 0;
  for (const o of orders) {
    if (!o.paid_at || o.status === "cancelado") continue;
    const d = new Date(o.paid_at);
    if (d < start || d >= end) continue;
    const idx = Math.floor((d.getTime() - start.getTime()) / 86400000);
    days[Math.min(6, Math.max(0, idx))] += Number(o.total);
    count++; total += Number(o.total);
  }
  return { days, count, total, todayIdx: (now.getDay() + 6) % 7 };
}

/** Frete combinado à mão: só vale para regiões fora de São Paulo capital (lá o frete é fixo). */
export const needsManualShipping = (o: Pick<Order, "city" | "uf"> & { pickup?: boolean }) => !o.pickup && shippingFor(o.city, o.uf) === null;

export const ORDERS_URL = process.env.NEXT_PUBLIC_ORDERS_URL ?? "https://pedidos.wondertea.com.br";

/** Mensagem de WhatsApp com o pedido fechado (produtos + frete combinado) para a cliente pagar o valor correto. */
export function orderMessage(o: Order, baseUrl = ORDERS_URL): string {
  const discount = Number(o.discount ?? 0);
  const lines = o.order_items.map((i) => `• ${i.quantity}× ${i.label}`);
  const frete = o.pickup ? "Entrega em mãos (sem frete)" : o.shipping_pending ? "a combinar" : brl(o.shipping ?? 0);
  const head = `Olá, ${o.customer_name.split(" ")[0]}! Aqui é da Wonder Tea 💛 Seu pedido #${o.number} ficou assim:`;
  const money = [`Produtos: ${brl(o.subtotal)}`, ...(discount > 0 ? [`Desconto: − ${brl(discount)}`] : []), `${o.pickup ? "Frete" : "Frete combinado"}: ${frete}`, `*Total: ${brl(o.total)}*`];
  const pay = o.paid_at
    ? `Como os produtos já foram pagos, falta apenas o frete (${brl(o.shipping ?? 0)}). PIX: ${PIX_ACCOUNT.key} — ${PIX_ACCOUNT.name} (${PIX_ACCOUNT.bank}).`
    : `Para pagar com PIX (copia e cola), acesse: ${baseUrl}/pedido/${o.id}`;
  return [head, "", ...lines, "", ...money, "", pay, "", "Qualquer dúvida, é só falar por aqui!"].join("\n");
}

/** Hoje no fuso de São Paulo, "AAAA-MM-DD". */
export const todaySP = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Data informada para um pedido (histórico): ISO ao meio-dia de São Paulo, ou undefined se for hoje (usa o horário real). Rejeita futuro e datas antes de 2024. */
export function orderDateISO(date: string | undefined, today = todaySP()): { ok: true; iso?: string } | { ok: false; error: string } {
  if (!date || date === today) return { ok: true };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, error: "Data do pedido inválida." };
  if (date > today) return { ok: false, error: "A data do pedido não pode ser no futuro." };
  if (date < "2024-01-01") return { ok: false, error: "Data do pedido muito antiga. Confira o ano." };
  return { ok: true, iso: `${date}T12:00:00-03:00` };
}
