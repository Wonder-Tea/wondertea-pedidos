"use client";
import { useEffect, useState } from "react";
import { orderBrief } from "@/app/actions";
import { LAST_ORDER_KEY } from "./RememberOrder";
import { brl } from "./order/ui";

/** Aviso no topo do site: "você tem um pedido aguardando pagamento". Só aparece se o pedido guardado neste aparelho ainda não foi pago. */
export default function PendingOrderBanner() {
  const [o, setO] = useState<{ id: string; number: number; total: number }>();
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const saved = JSON.parse(localStorage.getItem(LAST_ORDER_KEY) ?? "null") as { id?: string } | null;
        if (!saved?.id) return;
        const b = await orderBrief(saved.id);
        if (!alive) return;
        if (b && b.status === "aguardando_pagamento") setO({ id: saved.id, number: b.number, total: b.total });
        else if (!b || ["pago", "entregue", "cancelado"].includes(b.status)) localStorage.removeItem(LAST_ORDER_KEY);
      } catch { /* sem aviso */ }
    })();
    return () => { alive = false; };
  }, []);
  if (!o || hidden) return null;
  return (
    <div role="status" className="mb-3 flex items-center gap-3 rounded-2xl border border-gold-300 bg-gold-50 p-3 text-sm">
      <div className="min-w-0 flex-1 leading-snug">Você tem o <b>pedido #{o.number}</b> ({brl(o.total)}) aguardando pagamento.</div>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href={`/pedido/${o.id}`} className="btn-gold whitespace-nowrap !px-4 !py-2 text-sm">Pagar agora</a>
      <button type="button" aria-label="Dispensar aviso" className="h-8 w-8 shrink-0 rounded-full text-lg text-ink/60" onClick={() => setHidden(true)}>×</button>
    </div>
  );
}
