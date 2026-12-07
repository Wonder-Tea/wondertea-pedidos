"use client";
import { BOX_PHOTOS, COLLECTIONS, PRICES, TRIOS, flavorPhoto, trioShort, type Collection } from "@/lib/catalog";
import { boxContents } from "@/lib/pricing";
import { QtyControl, Thumb, brl } from "./ui";

export type Kind = "trios" | "box3" | "box6";
export type Tab = "box3" | "box6" | "unit";
export type Cart = { trios: Record<string, number>; box3: Record<string, number>; box6: Record<string, number> };
export type Zoom = { src: string; alt: string } | null;

const TABS: { id: Tab; label: string; price: number; suffix: string }[] = [
  { id: "box3", label: "Caixa de 3", price: PRICES.box3, suffix: "" },
  { id: "box6", label: "Caixa de 6", price: PRICES.box6, suffix: " cada" },
  { id: "unit", label: "Unitários", price: PRICES.unit, suffix: " cada" },
];

function BoxCard({ c, kind, cart, onBump, onZoom }: { c: Collection; kind: "box3" | "box6"; cart: Cart; onBump: (k: Kind, id: string, d: 1 | -1) => void; onZoom: (z: Zoom) => void }) {
  const photo = BOX_PHOTOS[`${kind}-${c.id}`];
  const stones = c.flavors.map((f) => flavorPhoto(f.id));
  const shown = kind === "box3" ? stones : [...stones, ...stones];
  return (
    <article className="card overflow-hidden">
      <div className={`grid place-items-center bg-gold-50 ${photo ? "aspect-[4/3]" : "aspect-[16/10]"}`}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <button type="button" className="h-full w-full" onClick={() => onZoom({ src: photo, alt: c.name })}><img src={photo} alt={`${c.name} — caixa de ${kind === "box3" ? 3 : 6}`} loading="lazy" className="h-full w-full object-cover" /></button>
        ) : (
          <div className="grid grid-cols-3 gap-x-2 gap-y-1">
            {shown.map((s, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={s} alt="" loading="lazy" className={`rounded-full border-2 border-white object-cover shadow ${kind === "box3" ? "h-16 w-16" : "h-[52px] w-[52px]"}`} />
            ))}
          </div>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-serif text-xl font-bold text-gold-700">{c.name}</h3>
        <ul className="mt-2 space-y-1.5">
          {c.flavors.map((f) => (
            <li key={f.id} className="flex items-center gap-2.5 text-sm">
              <Thumb src={flavorPhoto(f.id)} />
              <span>{kind === "box6" && <b>2× </b>}{f.name}{f.hasSugar && <span className="text-xs text-ink/60"> (contém açúcar)</span>}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between">
          <span className="font-semibold tabular-nums">{brl(PRICES[kind])}</span>
          <QtyControl value={cart[kind][c.id] ?? 0} onMinus={() => onBump(kind, c.id, -1)} onPlus={() => onBump(kind, c.id, 1)} />
        </div>
      </div>
    </article>
  );
}

export default function StepChoose({ tab, setTab, cart, onBump, onZoom }: { tab: Tab; setTab: (t: Tab) => void; cart: Cart; onBump: (k: Kind, id: string, d: 1 | -1) => void; onZoom: (z: Zoom) => void }) {
  return (
    <section className="space-y-3">
      <h2 className="font-serif text-2xl font-bold">Escolha seus chás <span className="whitespace-nowrap font-sans text-sm font-normal text-ink/70">(prazo de entrega: 1 semana)</span></h2>
      <div className="grid grid-cols-3 gap-2" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`rounded-xl border px-1 py-2.5 text-center leading-tight ${tab === t.id ? "border-gold-600 bg-gold-50" : "border-gold-100 bg-white"}`}>
            <b className="block text-[13.5px]">{t.label}</b>
            <span className="text-[12.5px] font-semibold text-gold-700">{brl(t.price)}{t.suffix}</span>
          </button>
        ))}
      </div>

      {tab === "unit" ? (
        <>
          <p className="rounded-xl bg-gold-50 p-3 text-sm">Cada sabor vem em um <b>trio</b>: 3 pedrinhas de formatos diferentes, <b>cada uma em sua embalagem individual</b>.</p>
          <div className="space-y-3">
            {TRIOS.map((t) => {
              const q = cart.trios[t.id] ?? 0;
              return (
                <article key={t.id} className="card overflow-hidden">
                  <button type="button" aria-label={`Ampliar ${trioShort(t)}`} onClick={() => onZoom({ src: t.photo, alt: trioShort(t) })} className="grid aspect-[5/2] w-full place-items-center bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.photo} alt={`Trio ${trioShort(t)}`} loading="lazy" className="max-h-full max-w-full object-contain" />
                  </button>
                  <div className="px-4 pb-4">
                    <h3 className="font-serif text-xl font-bold text-gold-700">{trioShort(t).charAt(0).toUpperCase() + trioShort(t).slice(1)}</h3>
                    {t.hasSugar && <p className="text-xs text-ink/60">Contém açúcar</p>}
                    <span className="my-2 inline-flex items-center gap-1.5 rounded-full border border-gold-100 bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-700">✓ 3 pedrinhas · embalagens individuais</span>
                    <div className="mt-1 flex items-center justify-between">
                      <span><b className="text-lg tabular-nums">{brl(PRICES.trio)}</b><small className="block text-xs text-ink/60">3 × {brl(PRICES.unit)}</small></span>
                      <QtyControl value={q} onMinus={() => onBump("trios", t.id, -1)} onPlus={() => onBump("trios", t.id, 1)} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-3">{COLLECTIONS.map((c) => <BoxCard key={c.id} c={c} kind={tab} cart={cart} onBump={onBump} onZoom={onZoom} />)}</div>
      )}
    </section>
  );
}
