export type FinOrder = { status: string; total: number | string; shipping: number | string | null; paid_at: string | null; created_at: string };
export type Expense = { id: string; spent_on: string; description: string; category: Category; amount: number | string };

export const CATEGORIES = ["insumos", "embalagens", "entrega", "outros"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = { insumos: "Insumos", embalagens: "Embalagens", entrega: "Entrega (motoboy)", outros: "Outros" };

/** Pedidos que já entraram dinheiro: de "Pago" em diante. */
export const PAID_STATUSES = ["pago", "em_producao", "pronto", "entregue"];

const TZ = "America/Sao_Paulo";
/** "2026-12" de uma data ISO, no fuso de São Paulo. */
export const monthKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 7);
export const currentMonth = () => monthKey(new Date().toISOString());
export const shiftMonth = (key: string, d: number) => { const [y, m] = key.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`; };
export const monthLabel = (key: string) => { const [y, m] = key.split("-").map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }); };

const n = (v: number | string | null | undefined) => Number(v ?? 0);
const cents = (v: number) => Math.round(v * 100) / 100;
/** Data em que o dinheiro entrou (sem data de pagamento, usa a do pedido). */
export const paidDate = (o: FinOrder) => o.paid_at ?? o.created_at;

export function revenueSummary(orders: FinOrder[], month: string) {
  const paid = orders.filter((o) => PAID_STATUSES.includes(o.status));
  const inMonth = paid.filter((o) => monthKey(paidDate(o)) === month);
  const sum = (l: FinOrder[]) => cents(l.reduce((s, o) => s + n(o.total), 0));
  const freight = (l: FinOrder[]) => cents(l.reduce((s, o) => s + n(o.shipping), 0));
  const pending = orders.filter((o) => o.status === "aguardando_pagamento");
  return { total: sum(paid), totalCount: paid.length, totalFreight: freight(paid), month: sum(inMonth), monthCount: inMonth.length, monthFreight: freight(inMonth), pending: sum(pending), pendingCount: pending.length };
}

export function expenseSummary(expenses: Expense[], month: string) {
  const inMonth = expenses.filter((e) => e.spent_on.slice(0, 7) === month);
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  for (const e of inMonth) byCategory[e.category] = cents(byCategory[e.category] + n(e.amount));
  const month$ = cents(inMonth.reduce((s, e) => s + n(e.amount), 0));
  const total = cents(expenses.reduce((s, e) => s + n(e.amount), 0));
  return { month: month$, total, byCategory, items: inMonth };
}
