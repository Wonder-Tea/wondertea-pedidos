"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { longDate, productionSummary, type Order } from "@/lib/orders";

export default function ImprimirProducao() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [err, setErr] = useState<string>();

  useEffect(() => {
    (async () => {
      const { data, error } = await browserClient().from("orders").select("*, order_items(*)").in("status", ["pago", "em_producao"]).order("number");
      if (error) setErr("Não foi possível carregar. Faça login no painel e tente de novo."); else setOrders((data ?? []) as Order[]);
    })();
  }, []);
  useEffect(() => { if (orders) setTimeout(() => window.print(), 400); }, [orders]);

  if (err) return <p className="p-8 text-center">{err}</p>;
  if (!orders) return <p className="p-8 text-center">Carregando…</p>;
  const prod = productionSummary(orders), total = prod.reduce((s, x) => s + x.qty, 0);
  const included = orders.filter((o) => o.order_items.some((i) => !i.produced)).map((o) => `#${o.number}`).join(", ");

  return (
    <div className="mx-auto my-6 max-w-[190mm] bg-white p-6 text-[13px] leading-snug text-black print:my-0 print:p-0">
      <style>{`@page{size:A4;margin:14mm}@media print{body{background:#fff!important}.no-print{display:none!important}}`}</style>
      <button className="no-print btn-gold fixed right-4 top-4" onClick={() => window.print()}>Imprimir</button>
      <div className="flex items-end justify-between border-b-2 border-black pb-2">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Wonder Tea" className="w-28 mix-blend-multiply" />
          <h1 className="font-serif text-2xl font-bold">Lista de produção</h1>
        </div>
        <span>{longDate()}</span>
      </div>
      {total === 0 ? <p className="mt-6 text-center text-base">Nada pendente de produção. 🎉</p> : (
        <>
          <table className="mt-3 w-full border-collapse">
            <thead><tr className="border-b border-black text-left text-xs uppercase"><th className="w-8 py-1">OK</th><th>Sabor</th><th className="w-16 text-right">Qtd</th></tr></thead>
            <tbody>
              {prod.map((r) => (
                <tr key={r.id} className="border-b border-neutral-300">
                  <td className="py-2"><span className="inline-block h-5 w-5 border-2 border-black" /></td>
                  <td className="py-2"><b>{r.shape}</b> <span className="text-neutral-600">({r.coll.replace("Wonder ", "")})</span><div className="text-xs text-neutral-600">{r.name}</div></td>
                  <td className="py-2 text-right text-lg font-bold">{r.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 flex justify-between border-t-2 border-black pt-2 text-base font-bold"><span>Total</span><span>{total} pedrinhas</span></div>
          <p className="mt-3 text-xs text-neutral-600">Pedidos incluídos: {included}</p>
        </>
      )}
    </div>
  );
}
