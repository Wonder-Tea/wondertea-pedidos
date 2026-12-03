"use client";
import { BOX_PHOTOS, COLLECTIONS, MIN_UNITS_PER_FLAVOR, PRICES, flavorPhoto, type Collection } from "@/lib/catalog";
import { boxContents } from "@/lib/pricing";
import { QtyControl, Thumb, brl } from "./ui";

export type Kind = "units" | "box3" | "box6";
export type Tab = "box3" | "box6" | "unit";
export type Cart = { units: Record<string, number>; box3: Record<string, number>; box6: Record<string, number> };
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
      <h2 className="font-serif text-2xl font-bold">Escolha seus chás</h2>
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
          <p className="rounded-xl bg-gold-50 p-3 text-sm">Nos unitários, o pedido mínimo é de <b>{MIN_UNITS_PER_FLAVOR} unidades do mesmo sabor</b>.</p>
          <div className="grid grid-cols-2 gap-2.5">
            {COLLECTIONS.flatMap((c) => c.flavors.map((f) => {
              const q = cart.units[f.id] ?? 0;
              return (
                <article key={f.id} className="card grid content-start justify-items-center gap-1 p-3 text-center">
                  <button type="button" aria-label={`Ampliar ${f.shape}`} onClick={() => onZoom({ src: flavorPhoto(f.id), alt: f.shape })} className="grid aspect-square w-full place-items-center rounded-xl bg-gold-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={flavorPhoto(f.id)} alt={f.shape} loading="lazy" className="aspect-square w-[78%] rounded-full object-cover shadow" />
                  </button>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-gold-700">{c.name.replace("Wonder ", "")}</span>
                  <b className="text-sm">{f.shape}</b>
                  <span className="line-clamp-2 min-h-[2.4em] text-xs text-ink/70">{f.name.replace(/^Chá de /, "")}{f.hasSugar ? " · contém açúcar" : ""}</span>
                  <span className="font-semibold tabular-nums">{brl(PRICES.unit)}</span>
                  {q > 0 ? <QtyControl value={q} onMinus={() => onBump("units", f.id, -1)} onPlus={() => onBump("units", f.id, 1)} />
                    : <button type="button" className="w-full rounded-full border-[1.5px] border-gold-600 py-2 text-[13.5px] font-semibold text-gold-700 active:bg-gold-50" onClick={() => onBump("units", f.id, 1)}>Adicionar {MIN_UNITS_PER_FLAVOR}</button>}
                </article>
              );
            }))}
          </div>
        </>
      ) : (
        <div className="space-y-3">{COLLECTIONS.map((c) => <BoxCard key={c.id} c={c} kind={tab} cart={cart} onBump={onBump} onZoom={onZoom} />)}</div>
      )}
    </section>
  );
}
