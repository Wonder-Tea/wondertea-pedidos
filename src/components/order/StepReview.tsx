"use client";
import { COLLECTION_BY_ID, FLAVOR_BY_ID, SHIPPING_SP_CAPITAL, flavorPhoto } from "@/lib/catalog";
import type { OrderLine, Quote } from "@/lib/pricing";
import { QtyControl, Thumb, brl } from "./ui";
import type { Kind } from "./StepChoose";

export function describeLine(l: OrderLine) {
  if (l.kind === "unit") {
    const f = FLAVOR_BY_ID.get(l.refId)!;
    return { title: f.shape, sub: `Unitário · ${f.name.replace(/^Chá de /, "")}`, photo: flavorPhoto(f.id) };
  }
  const c = COLLECTION_BY_ID.get(l.refId)!;
  return { title: c.name, sub: l.kind === "box3" ? "Caixa de 3" : "Caixa de 6", photo: flavorPhoto(c.flavors[0].id) };
}

export default function StepReview({ quote, onBump, onBack }: { quote: Quote; onBump: (k: Kind, id: string, d: 1 | -1) => void; onBack: () => void }) {
  return (
    <section className="space-y-3">
      <h2 className="font-serif text-2xl font-bold">Revise seu pedido</h2>
      {!quote.ok ? (
        <div className="card p-4 text-sm">{quote.errors[0]}</div>
      ) : (
        <>
          {quote.lines.map((l) => {
            const d = describeLine(l);
            const kind: Kind = l.kind === "unit" ? "units" : l.kind;
            return (
              <div key={`${l.kind}-${l.refId}`} className="card flex items-center justify-between gap-3 p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Thumb src={d.photo} size={44} />
                  <div className="min-w-0 text-sm"><b className="block">{d.title}</b><span className="block text-xs text-ink/70">{d.sub} · {brl(l.unitPrice)}</span><span className="font-semibold tabular-nums">{brl(l.total)}</span></div>
                </div>
                <QtyControl value={l.quantity} onMinus={() => onBump(kind, l.refId, -1)} onPlus={() => onBump(kind, l.refId, 1)} />
              </div>
            );
          })}
          <div className="card flex justify-between p-4"><span>Subtotal</span><b className="tabular-nums">{brl(quote.subtotal)}</b></div>
          <p className="rounded-xl bg-gold-50 p-3 text-sm">Entrega por motoboy: {brl(SHIPPING_SP_CAPITAL)} em São Paulo capital. Fora dela, calculamos pela sua região e avisamos no WhatsApp. O total final aparece no próximo passo.</p>
        </>
      )}
      <button type="button" onClick={onBack} className="mx-auto block py-1 text-gold-700 underline">← Voltar e adicionar mais chás</button>
    </section>
  );
}
