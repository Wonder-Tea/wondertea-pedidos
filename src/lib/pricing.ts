import {
  COLLECTION_BY_ID, PRICES, SHIPPING_SP_CAPITAL, TRIO_BY_ID, trioShort,
} from "./catalog";

export type CartInput = {
  trios: Record<string, number>; // trioId -> quantidade de trios (3 pedrinhas cada)
  box3: Record<string, number>; // collectionId -> quantidade de caixas
  box6: Record<string, number>;
};

export type OrderLine = {
  kind: "unit" | "box3" | "box6";
  refId: string;
  label: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

export type Quote =
  | { ok: true; lines: OrderLine[]; subtotal: number }
  | { ok: false; errors: string[] };

const isQty = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 500;

/** Calcula o pedido a partir apenas de IDs e quantidades. Nunca confia em preços vindos do navegador. */
export function quoteCart(cart: CartInput): Quote {
  const errors: string[] = [];
  const lines: OrderLine[] = [];

  for (const [id, qty] of Object.entries(cart.trios)) {
    if (!qty) continue;
    const t = TRIO_BY_ID.get(id);
    if (!t || !isQty(qty)) { errors.push(`Item inválido: ${id}`); continue; }
    // Gravado como kind "unit" (sem mudar o banco); ref_id = id do trio, quantidade = nº de trios.
    lines.push({ kind: "unit", refId: id, label: `Trio ${trioShort(t)} · 3 pedrinhas em embalagens individuais`, quantity: qty, unitPrice: PRICES.trio, total: qty * PRICES.trio });
  }

  for (const kind of ["box3", "box6"] as const) {
    for (const [id, qty] of Object.entries(cart[kind])) {
      if (!qty) continue;
      const c = COLLECTION_BY_ID.get(id);
      if (!c || !isQty(qty)) { errors.push(`Item inválido: ${id}`); continue; }
      const price = PRICES[kind];
      lines.push({ kind, refId: id, label: `${c.name} — caixa de ${kind === "box3" ? 3 : 6}`, quantity: qty, unitPrice: price, total: qty * price });
    }
  }

  if (errors.length) return { ok: false, errors };
  if (!lines.length) return { ok: false, errors: ["Seu carrinho está vazio."] };
  return { ok: true, lines, subtotal: lines.reduce((s, l) => s + l.total, 0) };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Frete fixo para São Paulo capital; fora dela, a combinar (null). */
export function shippingFor(city: string, uf: string): number | null {
  return norm(uf) === "sp" && norm(city) === "sao paulo" ? SHIPPING_SP_CAPITAL : null;
}

/** Composição (em unidades) de cada caixa: 3 sabores ×1, ou ×2 na caixa de 6. */
export function boxContents(kind: "box3" | "box6", collectionId: string) {
  const c = COLLECTION_BY_ID.get(collectionId);
  if (!c) return [];
  const mult = kind === "box3" ? 1 : 2;
  return c.flavors.map((f) => ({ flavor: f, quantity: mult }));
}

/** Próxima quantidade ao tocar em + (dir=1) ou − (dir=-1): passo de 1, nunca abaixo de 0. */
export function nextQty(_kind: "trios" | "box3" | "box6", cur: number, dir: 1 | -1): number {
  return Math.max(0, cur + dir);
}

/** Formatos das 3 pedrinhas de um trio (vazio para pedidos antigos de pedrinhas soltas). */
export function trioShapes(refId: string): string[] {
  return TRIO_BY_ID.get(refId)?.shapes ?? [];
}

export type DiscountInput = { type: "percent" | "amount"; value: number };

/** Desconto em reais sobre os produtos (nunca sobre o frete). Limitado ao subtotal, em centavos. */
export function discountAmount(subtotal: number, d?: DiscountInput): number {
  if (!d || !Number.isFinite(d.value) || d.value <= 0) return 0;
  const raw = d.type === "percent" ? (subtotal * Math.min(d.value, 100)) / 100 : d.value;
  return Math.min(Math.round(raw * 100) / 100, subtotal);
}
