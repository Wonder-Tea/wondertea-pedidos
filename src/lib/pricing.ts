import {
  COLLECTION_BY_ID, FLAVOR_BY_ID, MIN_UNITS_PER_FLAVOR, PRICES, SHIPPING_SP_CAPITAL,
} from "./catalog";

export type CartInput = {
  units: Record<string, number>; // flavorId -> quantidade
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

  for (const [id, qty] of Object.entries(cart.units)) {
    if (!qty) continue;
    const f = FLAVOR_BY_ID.get(id);
    if (!f || !isQty(qty)) { errors.push(`Item inválido: ${id}`); continue; }
    if (qty < MIN_UNITS_PER_FLAVOR) {
      errors.push(`${f.name} (${f.shape}): o pedido mínimo é de ${MIN_UNITS_PER_FLAVOR} unidades do mesmo sabor.`);
      continue;
    }
    lines.push({ kind: "unit", refId: id, label: `${f.name} — ${f.shape}`, quantity: qty, unitPrice: PRICES.unit, total: qty * PRICES.unit });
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

/** Próxima quantidade ao tocar em + (dir=1) ou − (dir=-1). Unitários pulam de 0 para o mínimo (5) e do mínimo para 0. */
export function nextQty(kind: "units" | "box3" | "box6", cur: number, dir: 1 | -1): number {
  if (kind === "units") {
    if (dir > 0) return cur === 0 ? MIN_UNITS_PER_FLAVOR : cur + 1;
    return cur <= MIN_UNITS_PER_FLAVOR ? 0 : cur - 1;
  }
  return Math.max(0, cur + dir);
}
