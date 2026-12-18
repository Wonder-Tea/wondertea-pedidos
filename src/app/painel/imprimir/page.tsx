"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { browserClient } from "@/lib/supabase-browser";
import { boxContents } from "@/lib/pricing";
import { STATUS_LABEL, addressLine, brl, fmtDate, itemDetail, type Order } from "@/lib/orders";

function Sheets() {
  const ids = (useSearchParams().get("ids") ?? "").split(",").filter((s) => /^[0-9a-f-]{36}$/i.test(s));
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [err, setErr] = useState<string>();

  useEffect(() => {
    (async () => {
      const { data, error } = await browserClient().from("orders").select("*, order_items(*)").in("id", ids).order("number");
      if (error || !data?.length) setErr("Pedido não encontrado ou sessão expirada. Faça login no painel e tente de novo.");
      else setOrders(data as Order[]);
    })();
  }, [ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (orders) setTimeout(() => window.print(), 400); }, [orders]);

  if (err) return <p className="p-8 text-center">{err}</p>;
  if (!orders) return <p className="p-8 text-center">Carregando…</p>;
  return (
    <div className="print-root">
      <style>{`@page{size:A4;margin:14mm}@media print{body{background:#fff!important}.no-print{display:none!important}.sheet{break-after:page}.sheet:last-child{break-after:auto}}`}</style>
      <button className="no-print btn-gold fixed right-4 top-4" onClick={() => window.print()}>Imprimir</button>
      {orders.map((o) => (
        <section key={o.id} className="sheet mx-auto my-6 max-w-[190mm] bg-white p-6 text-[13px] leading-snug text-black print:my-0 print:p-0">
          <div className="flex items-start justify-between border-b-2 border-black pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Wonder Tea" className="w-36 mix-blend-multiply" />
            <div className="text-right"><div className="text-3xl font-bold">Pedido #{o.number}</div><div>{fmtDate(o.created_at)}</div><div className="font-semibold">{STATUS_LABEL[o.status]}</div></div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-4">
            <div><div className="text-xs uppercase text-neutral-500">Cliente</div><div className="text-base font-semibold">{o.customer_name}</div><div>{o.customer_phone}</div></div>
            <div><div className="text-xs uppercase text-neutral-500">Entrega (motoboy)</div><div>{addressLine(o)}</div></div>
          </div>
          <table className="mt-4 w-full border-collapse">
            <thead><tr className="border-b border-black text-left text-xs uppercase"><th className="w-8 py-1">OK</th><th>Item</th><th className="w-12 text-right">Qtd</th><th className="w-24 text-right">Total</th></tr></thead>
            <tbody>
              {o.order_items.map((i) => (
                <tr key={i.id} className="border-b border-neutral-300 align-top">
                  <td className="py-2"><span className="inline-block h-5 w-5 border-2 border-black" /></td>
                  <td className="py-2"><b>{i.label}</b>{i.kind === "unit" ? (itemDetail(i) && <div className="text-xs">{itemDetail(i)}</div>) : <div className="text-xs">{boxContents(i.kind, i.ref_id).map((c) => `${c.quantity}× ${c.flavor.shape} (${c.flavor.name})`).join(" · ")}</div>}</td>
                  <td className="py-2 text-right text-base font-bold">{i.quantity}</td><td className="py-2 text-right">{brl(i.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 ml-auto w-56 space-y-1">
            <div className="flex justify-between"><span>Produtos</span><span>{brl(o.subtotal)}</span></div>
            {Number(o.discount ?? 0) > 0 && <div className="flex justify-between"><span>Desconto</span><span>− {brl(Number(o.discount))}</span></div>}
            <div className="flex justify-between"><span>Frete</span><span>{o.pickup ? "Entrega em mãos" : o.shipping_pending ? "a combinar" : brl(o.shipping ?? 0)}</span></div>
            <div className="flex justify-between border-t border-black pt-1 text-base font-bold"><span>Total</span><span>{brl(o.total)}</span></div>
            <div className="text-right text-xs">{o.paid_at ? "PIX confirmado" : "PIX NÃO confirmado"}</div>
          </div>
          {o.notes && <div className="mt-3 rounded border border-black p-2"><b>Observações:</b> {o.notes}</div>}
        </section>
      ))}
    </div>
  );
}

export default function Imprimir() { return <Suspense fallback={<p className="p-8 text-center">Carregando…</p>}><Sheets /></Suspense>; }
