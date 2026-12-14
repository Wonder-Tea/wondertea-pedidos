"use client";
import { useEffect } from "react";

export const LAST_ORDER_KEY = "wt-last-order";

/** Na página do pedido: guarda no aparelho o último pedido, para a cliente achar o caminho de volta. */
export default function RememberOrder({ id, number }: { id: string; number: number }) {
  useEffect(() => {
    try { localStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ id, number })); } catch { /* ignora */ }
  }, [id, number]);
  return null;
}
