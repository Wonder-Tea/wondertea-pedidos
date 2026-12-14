"use client";
import type { Fields } from "./order/StepDelivery";

type Cart = { trios: Record<string, number>; box3: Record<string, number>; box6: Record<string, number> };

/** Carrega os itens (e os dados de entrega) deste pedido de volta no formulário, para a cliente refazer ou ajustar sem escolher tudo de novo. */
export default function RebuildOrder({ cart, form }: { cart: Cart; form: Fields }) {
  function rebuild() {
    try {
      localStorage.setItem("wt-cart-v2", JSON.stringify(cart));
      sessionStorage.setItem("wt-form-v1", JSON.stringify(form));
    } catch { /* se falhar, a cliente abre o site e escolhe de novo */ }
    window.location.href = "/#passo-2";
  }
  return (
    <button type="button" onClick={rebuild} className="mt-4 w-full rounded-full border border-gold-300 bg-white px-4 py-3 font-semibold text-gold-700">
      Refazer este pedido
    </button>
  );
}
