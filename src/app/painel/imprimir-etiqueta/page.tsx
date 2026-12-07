"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { browserClient } from "@/lib/supabase-browser";
import { TagSheets } from "@/components/TagSheets";
import type { Order } from "@/lib/orders";

function Tags() {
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
  useEffect(() => { if (orders) setTimeout(() => window.print(), 600); }, [orders]);
  if (err) return <p className="p-8 text-center">{err}</p>;
  if (!orders) return <p className="p-8 text-center">Carregando…</p>;
  return <TagSheets orders={orders} />;
}

export default function Etiqueta() { return <Suspense fallback={<p className="p-8 text-center">Carregando…</p>}><Tags /></Suspense>; }
