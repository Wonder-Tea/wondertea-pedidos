"use client";
import { useEffect, useMemo, useState } from "react";
import { flavorPhoto } from "@/lib/catalog";
import { attentionCounts, brl, greeting, longDate, productionSummary, weekSummary, type Order } from "@/lib/orders";

export type Quick = "aguardando_pagamento" | "pago" | "frete" | "pronto";
const DAYS = ["S", "T", "Q", "Q", "S", "S", "D"];
const FOLD_KEY = "wt-hello-folded";

export default function Welcome({ orders, active, onQuick }: { orders: Order[]; active: string; onQuick: (f: Quick) => void }) {
  const [folded, setFolded] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { try { setFolded(localStorage.getItem(FOLD_KEY) === "1"); } catch { /* ignora */ } }, []);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []);
  const toggleFold = () => setFolded((f) => { try { localStorage.setItem(FOLD_KEY, f ? "0" : "1"); } catch { /* ignora */ } return !f; });

  const c = useMemo(() => attentionCounts(orders), [orders]);
  const prod = useMemo(() => productionSummary(orders), [orders]);
  const week = useMemo(() => weekSummary(orders, now), [orders, now]);
  const total = prod.reduce((s, x) => s + x.qty, 0);
  const need = c.aguardando + c.iniciar + c.frete;
  const rows = expanded ? prod : prod.slice(0, 5);
  const maxDay = Math.max(1, ...week.days), maxQty = prod[0]?.qty ?? 1;

  const chips: { id: Quick; n: number; label: string; cls: string }[] = [
    { id: "aguardando_pagamento", n: c.aguardando, label: "aguardando pagamento", cls: "bg-amber-100 text-amber-900" },
    { id: "pago", n: c.iniciar, label: "pagos, prontos para começar", cls: "bg-sky-100 text-sky-900" },
    { id: "frete", n: c.frete, label: "frete a combinar", cls: "bg-orange-100 text-orange-900" },
    { id: "pronto", n: c.prontos, label: "prontos para entrega", cls: "bg-violet-100 text-violet-900" },
  ];

  return (
    <section aria-label="Resumo do dia" className="mb-3 grid grid-cols-[minmax(0,1fr)] gap-3.5 rounded-[20px] border border-gold-300 bg-gradient-to-b from-gold-100 to-gold-50 p-4">
      <div className="flex items-start justify-between gap-2">
        <div><h2 className="font-serif text-[27px] font-bold leading-[1.05]">{greeting(now)}</h2><p className="mt-0.5 text-[13px] text-ink/70">{longDate(now)}</p></div>
        <button type="button" onClick={toggleFold} aria-expanded={!folded} className="whitespace-nowrap py-1.5 text-[13px] font-semibold text-gold-700">{folded ? "Expandir ▾" : "Recolher ▴"}</button>
      </div>

      {folded ? (
        <p className="text-[13.5px] text-ink/70">{total ? `${total} pedrinhas para produzir` : "Nada pendente de produção"} · {need} {need === 1 ? "item precisa" : "itens precisam"} de você</p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink/60">Precisam de você</h3>
            <div className="grid grid-cols-2 gap-2">
              {chips.map((k) => (
                <button key={k.id} type="button" onClick={() => onQuick(k.id)} aria-pressed={active === k.id}
                  className={`grid min-w-0 gap-0.5 rounded-2xl border-2 px-3 py-2.5 text-left ${k.cls} ${k.n ? "" : "opacity-55"} ${active === k.id ? "border-ink" : "border-transparent"}`}>
                  <b className="text-2xl leading-none tabular-nums">{k.n}</b><span className="text-[12.5px] leading-tight">{k.label}</span>
                </button>
              ))}
            </div>
          </div>

          {total === 0 ? (
            <div className="card grid grid-cols-[minmax(0,1fr)] justify-items-center gap-1 p-4 text-center"><b className="font-serif text-2xl">Tudo produzido por aqui! 🎉</b><span className="text-[13.5px] text-ink/70">Quando entrar um pedido pago, ele aparece neste quadro.</span></div>
          ) : (
            <div className="card grid grid-cols-[minmax(0,1fr)] gap-2 p-3">
              <div className="flex items-baseline justify-between gap-2"><b>Para produzir</b><span><span className="font-serif text-3xl font-bold tabular-nums text-gold-700" style={{ fontFeatureSettings: '"lnum"' }}>{total}</span> <span className="text-sm text-ink/60">pedrinhas</span></span></div>
              {rows.map((r) => (
                <div key={r.id} className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={flavorPhoto(r.id)} alt="" loading="lazy" className="h-[38px] w-[38px] shrink-0 rounded-full object-cover" />
                  <div className="min-w-0 flex-1 leading-tight"><b className="block text-sm">{r.shape}</b><span className="block truncate text-xs text-ink/60">{r.coll.replace("Wonder ", "")} · {r.name.replace(/^Chá de /, "")}</span>
                    <div className="mt-1 h-1 overflow-hidden rounded bg-gold-100"><i className="block h-full rounded bg-gold-600" style={{ width: `${Math.round((r.qty / maxQty) * 100)}%` }} /></div></div>
                  <span className="text-xl font-semibold tabular-nums">{r.qty}</span>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-0.5">
                {prod.length > 5 && <button type="button" className="rounded-full border-[1.5px] border-gold-300 px-4 py-2.5 text-sm font-semibold text-gold-700" onClick={() => setExpanded((e) => !e)}>{expanded ? "Ver menos" : `Ver tudo (${prod.length} sabores)`}</button>}
                <button type="button" className="btn-gold !px-4 !py-2.5 text-sm" onClick={() => window.open("/painel/imprimir-producao", "_blank")}>Imprimir lista</button>
              </div>
            </div>
          )}

          <div className="card grid grid-cols-[minmax(0,1fr)] gap-2 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><b>Esta semana · {week.count} {week.count === 1 ? "pedido" : "pedidos"}</b><b className="tabular-nums text-gold-700">{brl(week.total)} pagos</b></div>
            <div className="grid h-16 grid-cols-7 items-end gap-1.5" role="img" aria-label={`Valor pago por dia da semana, total ${brl(week.total)}`}>
              {week.days.map((v, i) => (
                <div key={i} className="grid h-full grid-rows-[1fr_auto] items-end justify-items-center gap-0.5">
                  <i className={`w-full self-end rounded-t-md rounded-b-[3px] ${i === week.todayIdx ? "bg-gold-600" : "bg-gold-300"}`} style={{ height: `${Math.max(4, Math.round((v / maxDay) * 100))}%` }} title={brl(v)} />
                  <span className={`text-[11px] ${i === week.todayIdx ? "font-semibold text-ink" : "text-ink/60"}`}>{DAYS[i]}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
