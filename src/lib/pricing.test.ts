import { describe, expect, it } from "vitest";
import { quoteCart, shippingFor, boxContents, nextQty, discountAmount } from "./pricing";
import { buildPix } from "./pix";

const empty = { trios: {}, box3: {}, box6: {} };

describe("quoteCart", () => {
  it("calcula trios (R$ 66), caixas de 3 e de 6", () => {
    const q = quoteCart({ trios: { "trio-mar": 2 }, box3: { blossom: 1 }, box6: { garden: 2 } });
    expect(q.ok && q.subtotal).toBe(2 * 66 + 58 + 2 * 88);
  });
  it("um trio custa 3 pedrinhas de R$ 22 e não há mínimo além de 1 trio", () => {
    const q = quoteCart({ ...empty, trios: { "trio-natal": 1 } });
    expect(q.ok && q.subtotal).toBe(66);
    expect(q.ok && q.lines[0].label).toContain("embalagens individuais");
  });
  it("rejeita trio inexistente", () => {
    expect(quoteCart({ ...empty, trios: { "sea-estrela": 5 } }).ok).toBe(false);
  });
  it("rejeita ids inválidos e carrinho vazio", () => {
    expect(quoteCart({ ...empty, box3: { nope: 1 } }).ok).toBe(false);
    expect(quoteCart(empty).ok).toBe(false);
  });
});

describe("frete", () => {
  it("R$17 só para São Paulo capital", () => {
    expect(shippingFor("São Paulo", "SP")).toBe(17);
    expect(shippingFor("sao paulo", "sp")).toBe(17);
    expect(shippingFor("Campinas", "SP")).toBeNull();
    expect(shippingFor("São Paulo", "RJ")).toBeNull();
  });
});

describe("caixas", () => {
  it("caixa de 6 = 2x cada sabor da de 3", () => {
    expect(boxContents("box3", "sea").map((c) => c.quantity)).toEqual([1, 1, 1]);
    expect(boxContents("box6", "sea").map((c) => c.quantity)).toEqual([2, 2, 2]);
  });
});

describe("pix", () => {
  it("gera payload com CRC válido e valor", () => {
    const p = buildPix({ key: "wonder_tea@yahoo.com", name: "Adriana Gurevich", city: "Sao Paulo", amount: 75, txid: "WT123" });
    expect(p).toMatch(/6304[0-9A-F]{4}$/);
    expect(p).toContain("5405" + "75.00");
  });
});

describe("nextQty", () => {
  it("passo de 1, nunca abaixo de 0", () => {
    expect(nextQty("trios", 0, 1)).toBe(1);
    expect(nextQty("trios", 1, -1)).toBe(0);
    expect(nextQty("trios", 0, -1)).toBe(0);
    expect(nextQty("box6", 2, 1)).toBe(3);
  });
});

describe("discountAmount", () => {
  it("percentual e valor fixo sobre os produtos", () => {
    expect(discountAmount(200, { type: "percent", value: 10 })).toBe(20);
    expect(discountAmount(58, { type: "percent", value: 15 })).toBe(8.7);
    expect(discountAmount(200, { type: "amount", value: 15 })).toBe(15);
  });
  it("nunca passa do subtotal, ignora negativos e vazios", () => {
    expect(discountAmount(100, { type: "amount", value: 500 })).toBe(100);
    expect(discountAmount(100, { type: "percent", value: 250 })).toBe(100);
    expect(discountAmount(100, { type: "amount", value: -5 })).toBe(0);
    expect(discountAmount(100)).toBe(0);
  });
});
