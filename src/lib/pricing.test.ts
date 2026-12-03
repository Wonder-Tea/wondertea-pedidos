import { describe, expect, it } from "vitest";
import { quoteCart, shippingFor, boxContents, nextQty } from "./pricing";
import { buildPix } from "./pix";

const empty = { units: {}, box3: {}, box6: {} };

describe("quoteCart", () => {
  it("calcula unitários, caixas de 3 e de 6", () => {
    const q = quoteCart({ units: { "sea-estrela": 5 }, box3: { blossom: 1 }, box6: { garden: 2 } });
    expect(q.ok && q.subtotal).toBe(5 * 20 + 58 + 2 * 88);
  });
  it("exige mínimo de 5 do mesmo sabor", () => {
    const q = quoteCart({ ...empty, units: { "sea-estrela": 4 } });
    expect(q.ok).toBe(false);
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
  it("unitários: 0 → 5 → 6 e 6 → 5 → 0", () => {
    expect(nextQty("units", 0, 1)).toBe(5);
    expect(nextQty("units", 5, 1)).toBe(6);
    expect(nextQty("units", 6, -1)).toBe(5);
    expect(nextQty("units", 5, -1)).toBe(0);
  });
  it("caixas: passo de 1, nunca abaixo de 0", () => {
    expect(nextQty("box3", 0, -1)).toBe(0);
    expect(nextQty("box6", 2, 1)).toBe(3);
  });
});
