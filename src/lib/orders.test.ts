import { describe, expect, it } from "vitest";
import { attentionCounts, productionSummary, weekSummary, type Order } from "./orders";

const o = (p: Partial<Order>): Order => ({ id: "x", number: 1, status: "pago", customer_name: "A", customer_phone: "1", cep: "1", street: "r", address_number: "1", complement: null, district: "b", city: "São Paulo", uf: "SP", notes: null, subtotal: 58, shipping: 17, shipping_pending: false, total: 75, paid_at: null, created_at: "2026-12-01T10:00:00", order_items: [], ...p });
const item = (kind: "unit" | "box3" | "box6", ref_id: string, quantity: number, produced = false) => ({ id: Math.random().toString(), order_id: "x", kind, ref_id, label: "", quantity, unit_price: 0, total: 0, produced });

describe("productionSummary", () => {
  it("abre as caixas por sabor e ignora pedidos não pagos e itens já produzidos", () => {
    const s = productionSummary([
      o({ status: "pago", order_items: [item("box6", "sea", 1), item("unit", "sea-estrela", 5)] }),
      o({ status: "aguardando_pagamento", order_items: [item("box3", "sea", 9)] }),
      o({ status: "em_producao", order_items: [item("box3", "sea", 1, true)] }),
    ]);
    const estrela = s.find((x) => x.id === "sea-estrela")!;
    expect(estrela.qty).toBe(2 + 5);
    expect(estrela.coll).toBe("Wonder Sea");
    expect(s.reduce((a, b) => a + b.qty, 0)).toBe(6 + 5);
  });
  it("cada trio gera 1 pedrinha de cada formato por trio", () => {
    const s = productionSummary([o({ status: "pago", order_items: [item("unit", "trio-natal", 2)] })]);
    expect(s.map((x) => [x.shape, x.qty])).toEqual([["Árvore", 2], ["Gingerbread", 2], ["Presente", 2]]);
    expect(s.every((x) => x.coll === "Unitários (trio)")).toBe(true);
  });
});

describe("attentionCounts", () => {
  it("conta frete a combinar só em pedidos pagos ou adiante", () => {
    const c = attentionCounts([
      o({ status: "aguardando_pagamento", shipping_pending: true }),
      o({ status: "pago", shipping_pending: true }),
      o({ status: "pago" }), o({ status: "pronto" }),
    ]);
    expect(c).toEqual({ aguardando: 1, iniciar: 2, frete: 1, prontos: 1 });
  });
});

describe("weekSummary", () => {
  it("soma por dia a semana de segunda a domingo e ignora cancelados", () => {
    const now = new Date("2026-12-03T15:00:00"); // quinta
    const w = weekSummary([
      o({ paid_at: "2026-11-30T09:00:00", total: 100 }), // segunda
      o({ paid_at: "2026-12-03T09:00:00", total: 50 }),  // quinta
      o({ paid_at: "2026-12-03T10:00:00", total: 70, status: "cancelado" }),
      o({ paid_at: "2026-11-29T09:00:00", total: 999 }), // semana passada
    ], now);
    expect(w.days).toEqual([100, 0, 0, 50, 0, 0, 0]);
    expect(w.count).toBe(2); expect(w.total).toBe(150); expect(w.todayIdx).toBe(3);
  });
});

import { orderShortLines } from "./orders";
describe("orderShortLines", () => {
  it("resume trios e caixas", () => {
    const base = { id: "x", order_id: "o", unit_price: 0, total: 0, produced: false, label: "" };
    expect(orderShortLines([
      { ...base, kind: "unit", ref_id: "trio-blossom", quantity: 2 },
      { ...base, kind: "box6", ref_id: "blossom", quantity: 1 },
    ])).toEqual(["2× Trio hibisco e rosas", "1× Caixa de 6 Blossom"]);
  });
});

import { orderToCart } from "./orders";
describe("orderToCart", () => {
  it("reconstrói o carrinho e acusa itens fora do catálogo", () => {
    const base = { id: "x", order_id: "o", unit_price: 0, total: 0, produced: false, label: "Antigo" };
    const r = orderToCart([
      { ...base, kind: "unit", ref_id: "trio-mar", quantity: 2 },
      { ...base, kind: "box3", ref_id: "blossom", quantity: 1 },
      { ...base, kind: "unit", ref_id: "blossom-acerola", quantity: 5 },
    ]);
    expect(r.cart).toEqual({ trios: { "trio-mar": 2 }, box3: { blossom: 1 }, box6: {} });
    expect(r.unknown).toEqual(["Antigo"]);
  });
});

import { orderMessage, needsManualShipping } from "./orders";
describe("frete combinado e mensagem de WhatsApp", () => {
  const items = [{ id: "i", order_id: "o", kind: "box3" as const, ref_id: "blossom", label: "Wonder Blossom — caixa de 3", quantity: 2, unit_price: 58, total: 116, produced: false }];
  const osasco = o({ id: "abc", number: 1050, customer_name: "Ana Souza", city: "Osasco", subtotal: 116, shipping: 25, shipping_pending: false, total: 141, order_items: items });
  it("só Osasco etc. precisa de frete manual", () => {
    expect(needsManualShipping(osasco)).toBe(true);
    expect(needsManualShipping(o({}))).toBe(false);
  });
  it("entrega em mãos não precisa de frete e aparece na mensagem", () => {
    const maos = { ...osasco, pickup: true, shipping: 0, total: 116 };
    expect(needsManualShipping(maos)).toBe(false);
    const m = orderMessage(maos, "https://x.test");
    expect(m).toContain("Frete: Entrega em mãos (sem frete)");
    expect(m).not.toContain("Frete combinado");
  });
  it("mensagem traz itens, frete, total e link do PIX", () => {
    const m = orderMessage(osasco, "https://x.test");
    expect(m).toContain("Olá, Ana!");
    expect(m).toContain("2× Wonder Blossom — caixa de 3");
    expect(m).toContain("Frete combinado: R$");
    expect(m).toContain("*Total:");
    expect(m).toContain("https://x.test/pedido/abc");
  });
  it("pedido já pago pede só o frete e usa a chave PIX, sem link", () => {
    const m = orderMessage({ ...osasco, paid_at: "2026-12-01T10:00:00" }, "https://x.test");
    expect(m).toContain("falta apenas o frete");
    expect(m).toContain("wonder_tea@yahoo.com");
    expect(m).not.toContain("/pedido/abc");
  });
});

import { newOrderText } from "./telegram";
describe("newOrderText", () => {
  it("monta o aviso sem telefone nem endereço completo", () => {
    const t = newOrderText({ number: 1051, customerName: "Mariana Albuquerque de Souza", city: "Osasco", uf: "sp", total: 141, shippingPending: true,
      items: [{ kind: "box3", ref_id: "blossom", quantity: 2, label: "x" }, { kind: "unit", ref_id: "trio-mar", quantity: 1, label: "y" }] }, "https://p.test");
    expect(t).toContain("Novo pedido #1051");
    expect(t).toContain("Mariana S. · Osasco/SP");
    expect(t).toContain("2× Caixa de 3 Blossom");
    expect(t).toContain("frete a combinar");
    expect(t).not.toContain("Albuquerque");
  });
});

import { revenueSummary, expenseSummary, shiftMonth, monthKey } from "./finance";
describe("finanças", () => {
  const ord = (status: string, total: number, shipping: number | null, paid_at: string | null, created_at = "2026-11-02T12:00:00Z") => ({ status, total, shipping, paid_at, created_at });
  const orders = [
    ord("pago", 100, 17, "2026-12-03T15:00:00Z"),
    ord("entregue", 200, 0, "2026-11-20T15:00:00Z"),
    ord("em_producao", 50, null, null, "2026-12-05T12:00:00Z"),
    ord("aguardando_pagamento", 70, 17, null),
    ord("cancelado", 999, 17, "2026-12-01T12:00:00Z"),
  ];
  it("conta só pagos em diante; mês pela data de pagamento (ou do pedido)", () => {
    const r = revenueSummary(orders, "2026-12");
    expect(r.total).toBe(350);
    expect(r.month).toBe(150); // 100 pago + 50 sem paid_at (usa created_at de dezembro)
    expect(r.monthFreight).toBe(17);
    expect(r.pending).toBe(70);
    expect(revenueSummary(orders, "2026-11").month).toBe(200);
  });
  it("custos por mês e categoria", () => {
    const e = expenseSummary([
      { id: "1", spent_on: "2026-12-02", description: "a", category: "insumos", amount: "120.50" },
      { id: "2", spent_on: "2026-12-10", description: "b", category: "entrega", amount: 25 },
      { id: "3", spent_on: "2026-11-30", description: "c", category: "insumos", amount: 10 },
    ], "2026-12");
    expect(e.month).toBe(145.5);
    expect(e.total).toBe(155.5);
    expect(e.byCategory.insumos).toBe(120.5);
  });
  it("navega entre meses e usa o fuso de São Paulo", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthKey("2026-12-01T02:00:00Z")).toBe("2026-11"); // 23h do dia 30/11 em SP
  });
});

import { orderDateISO } from "./orders";
describe("orderDateISO", () => {
  it("hoje usa o horário real; passado vira meio-dia de SP; futuro e muito antigo são recusados", () => {
    expect(orderDateISO("2026-12-15", "2026-12-15")).toEqual({ ok: true });
    expect(orderDateISO(undefined, "2026-12-15")).toEqual({ ok: true });
    expect(orderDateISO("2026-11-03", "2026-12-15")).toEqual({ ok: true, iso: "2026-11-03T12:00:00-03:00" });
    expect(orderDateISO("2026-12-20", "2026-12-15").ok).toBe(false);
    expect(orderDateISO("2019-01-01", "2026-12-15").ok).toBe(false);
    expect(orderDateISO("abc", "2026-12-15").ok).toBe(false);
  });
});
