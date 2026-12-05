"use client";
import { useEffect } from "react";

/** Pedido concluído: limpa o carrinho e os dados guardados no navegador. */
export default function ClearCart() {
  useEffect(() => {
    try { localStorage.removeItem("wt-cart-v2"); localStorage.removeItem("wt-cart-v1"); sessionStorage.removeItem("wt-form-v1"); } catch { /* ignora */ }
  }, []);
  return null;
}
