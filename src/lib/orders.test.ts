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
