"use client";
import { useState } from "react";
import type { OrderLine } from "@/lib/pricing";
import { brl } from "./ui";
import { describeLine } from "./StepReview";

export type Fields = { name: string; phone: string; cep: string; street: string; number: string; complement: string; district: string; city: string; uf: string; notes: string };

export default function StepDelivery({ f, set, cepMsg, onCep, lines, subtotal, shipping, pickup, setPickup, onSubmit }: {
  f: Fields; set: (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void; cepMsg?: string;
  onCep: (v: string) => void; lines: OrderLine[]; subtotal: number; shipping: number | null | undefined; pickup: boolean; setPickup: (v: boolean) => void; onSubmit: (e: React.FormEvent) => void;
}) {
  const [open, setOpen] = useState(false);
  const total = subtotal + (shipping ?? 0);
  return (
    <form id="order-form" onSubmit={onSubmit} className="space-y-3">
      <h2 className="font-serif text-2xl font-bold">Dados e entrega</h2>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="card w-full p-3.5 text-left">
        <div className="flex items-center justify-between gap-2"><b>Seu pedido · {brl(subtotal)}</b><span className="text-sm text-ink/70">{open ? "Recolher ▴" : "Ver ▾"}</span></div>
        {open && (
          <div className="mt-2 space-y-1 border-t border-gold-100 pt-2 text-sm">
            {lines.map((l) => { const d = describeLine(l); return <div key={`${l.kind}-${l.refId}`} className="flex justify-between gap-3"><span>{l.quantity}× {d.title} <span className="text-ink/60">({d.sub.split(" ·")[0]})</span></span><span className="tabular-nums">{brl(l.total)}</span></div>; })}
          </div>
        )}
      </button>

      <input id="f-name" className="input" placeholder="Nome completo" autoComplete="name" required value={f.name} onChange={set("name")} />
      <input id="f-phone" className="input" placeholder="WhatsApp com DDD" inputMode="tel" autoComplete="tel" required value={f.phone} onChange={set("phone")} />
      <input id="f-cep" className="input" placeholder="CEP" inputMode="numeric" autoComplete="postal-code" required value={f.cep} onChange={(e) => { set("cep")(e); onCep(e.target.value); }} />
      {cepMsg && <p className="text-sm text-ink/70">{cepMsg}</p>}
      <input id="f-street" className="input" placeholder="Rua / Avenida" required value={f.street} onChange={set("street")} />
      <div className="grid grid-cols-2 gap-3">
        <input id="f-number" className="input" placeholder="Número" required value={f.number} onChange={set("number")} />
        <input id="f-compl" className="input" placeholder="Complemento" value={f.complement} onChange={set("complement")} />
      </div>
      <input id="f-district" className="input" placeholder="Bairro" required value={f.district} onChange={set("district")} />
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <input id="f-city" className="input" placeholder="Cidade" required value={f.city} onChange={set("city")} />
        <input id="f-uf" className="input" placeholder="UF" maxLength={2} required value={f.uf} onChange={set("uf")} />
      </div>
      <textarea id="f-notes" className="input" rows={2} placeholder="Observações (opcional)" value={f.notes} onChange={set("notes")} />

      <label className="card flex cursor-pointer items-start gap-3 p-3.5 text-sm">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={pickup} onChange={(e) => setPickup(e.target.checked)} />
        <span><b>Entrega em mãos (sem frete)</b><span className="block text-xs text-ink/70">Para quem combinou de receber o pedido pessoalmente com a gente.</span></span>
      </label>

      <dl className="card space-y-1 p-4 text-sm">
        <div className="flex justify-between"><dt>Produtos</dt><dd className="tabular-nums">{brl(subtotal)}</dd></div>
        <div className="flex justify-between"><dt>{pickup ? "Entrega" : "Entrega (motoboy)"}</dt><dd>{pickup ? "em mãos · sem frete" : shipping === undefined ? "informe o CEP" : shipping === null ? "a combinar" : brl(shipping)}</dd></div>
        <div className="flex justify-between border-t border-gold-100 pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{brl(total)}{!pickup && shipping === null && " + frete"}</dd></div>
        {!pickup && shipping === null && <p className="pt-1 text-xs text-ink/70">Fora de São Paulo capital, calculamos o frete pela sua região e te avisamos no WhatsApp antes do pagamento.</p>}
      </dl>
    </form>
  );
}
