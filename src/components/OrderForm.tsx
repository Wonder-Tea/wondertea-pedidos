"use client";
import { useMemo, useState, useTransition } from "react";
import { COLLECTIONS, MIN_UNITS_PER_FLAVOR, PRICES } from "@/lib/catalog";
import { boxContents, quoteCart, shippingFor } from "@/lib/pricing";
import { submitOrder } from "@/app/actions";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Tab = "box3" | "box6" | "unit";
type Qty = Record<string, number>;

function Stepper({ value, onChange, step = 1 }: { value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="diminuir" className="h-10 w-10 rounded-full border border-gold-300 text-xl text-gold-700" onClick={() => onChange(Math.max(0, value - step))}>−</button>
      <span className="w-8 text-center font-semibold tabular-nums">{value}</span>
      <button type="button" aria-label="aumentar" className="h-10 w-10 rounded-full border border-gold-300 text-xl text-gold-700" onClick={() => onChange(value + step)}>+</button>
    </div>
  );
}

export default function OrderForm() {
  const [tab, setTab] = useState<Tab>("box3");
  const [units, setUnits] = useState<Qty>({});
  const [box3, setBox3] = useState<Qty>({});
  const [box6, setBox6] = useState<Qty>({});
  const [f, setF] = useState({ name: "", phone: "", cep: "", street: "", number: "", complement: "", district: "", city: "", uf: "", notes: "" });
  const [error, setError] = useState<string>();
  const [cepMsg, setCepMsg] = useState<string>();
  const [pending, start] = useTransition();

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const bump = (setter: React.Dispatch<React.SetStateAction<Qty>>, id: string, n: number) => setter((p) => ({ ...p, [id]: n }));

  const quote = useMemo(() => quoteCart({ units, box3, box6 }), [units, box3, box6]);
  const subtotal = quote.ok ? quote.subtotal : 0;
  const shipping = f.city && f.uf ? shippingFor(f.city, f.uf) : undefined;
  const itemCount = [units, box3, box6].flatMap((m) => Object.values(m)).reduce((a, b) => a + b, 0);

  async function lookupCep(raw: string) {
    const cep = raw.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setCepMsg("Buscando endereço…");
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const j = await r.json();
      if (j.erro) { setCepMsg("CEP não encontrado — preencha manualmente."); return; }
      setF((p) => ({ ...p, street: j.logradouro ?? "", district: j.bairro ?? "", city: j.localidade ?? "", uf: j.uf ?? "" }));
      setCepMsg(undefined);
    } catch { setCepMsg("Não consegui buscar o CEP — preencha manualmente."); }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!quote.ok) { setError(quote.errors[0]); return; }
    start(async () => {
      const res = await submitOrder({ cart: { units, box3, box6 }, name: f.name, phone: f.phone, cep: f.cep, street: f.street, number: f.number, complement: f.complement, district: f.district, city: f.city, uf: f.uf, notes: f.notes });
      if (res?.error) setError(res.error);
    });
  }

  const tabs: { id: Tab; label: string; price: number }[] = [
    { id: "box3", label: "Caixa de 3", price: PRICES.box3 },
    { id: "box6", label: "Caixa de 6", price: PRICES.box6 },
    { id: "unit", label: "Unitários", price: PRICES.unit },
  ];

  return (
    <form onSubmit={submit} className="space-y-8">
      <section>
        <h2 className="mb-3 font-serif text-2xl font-semibold">1 · Escolha seus chás</h2>
        <div className="grid grid-cols-3 gap-2" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`rounded-xl border px-2 py-3 text-center text-sm ${tab === t.id ? "border-gold-500 bg-gold-50 font-semibold" : "border-gold-100 bg-white"}`}>
              {t.label}<br /><span className="text-gold-700">{brl(t.price)}{t.id === "unit" ? " cada" : ""}</span>
            </button>
          ))}
        </div>

        {tab === "unit" && (
          <p className="mt-3 rounded-xl bg-gold-50 p-3 text-sm">Nos unitários, o pedido mínimo é de <b>{MIN_UNITS_PER_FLAVOR} unidades do mesmo sabor</b>.</p>
        )}

        <div className="mt-4 space-y-4">
          {COLLECTIONS.map((c) => (
            <article key={c.id} className="card p-4">
              <h3 className="font-serif text-xl font-semibold text-gold-700">{c.name}</h3>
              {tab !== "unit" ? (
                <>
                  <ul className="mt-2 space-y-1 text-sm">
                    {boxContents(tab, c.id).map(({ flavor, quantity }) => (
                      <li key={flavor.id}>{quantity > 1 ? `${quantity}× ` : ""}{flavor.name}{flavor.hasSugar && <span className="text-xs text-ink/60"> (contém açúcar)</span>}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-semibold">{brl(PRICES[tab])}</span>
                    <Stepper value={(tab === "box3" ? box3 : box6)[c.id] ?? 0} onChange={(n) => bump(tab === "box3" ? setBox3 : setBox6, c.id, n)} />
                  </div>
                </>
              ) : (
                <ul className="mt-2 divide-y divide-gold-100">
                  {c.flavors.map((fl) => {
                    const q = units[fl.id] ?? 0;
                    return (
                      <li key={fl.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="text-sm"><b>{fl.shape}</b><br />{fl.name}{fl.hasSugar && <span className="text-xs text-ink/60"> (contém açúcar)</span>}
                          {q > 0 && q < MIN_UNITS_PER_FLAVOR && <span className="block text-xs text-red-700">Mínimo de {MIN_UNITS_PER_FLAVOR} unidades</span>}
                        </div>
                        <Stepper value={q} onChange={(n) => bump(setUnits, fl.id, n === 1 && q === 0 ? MIN_UNITS_PER_FLAVOR : n === MIN_UNITS_PER_FLAVOR - 1 && q === MIN_UNITS_PER_FLAVOR ? 0 : n)} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">2 · Seus dados e entrega</h2>
        <input className="input" placeholder="Nome completo" autoComplete="name" required value={f.name} onChange={set("name")} />
        <input className="input" placeholder="WhatsApp com DDD" inputMode="tel" autoComplete="tel" required value={f.phone} onChange={set("phone")} />
        <input className="input" placeholder="CEP" inputMode="numeric" autoComplete="postal-code" required value={f.cep}
          onChange={(e) => { set("cep")(e); lookupCep(e.target.value); }} />
        {cepMsg && <p className="text-sm text-ink/70">{cepMsg}</p>}
        <input className="input" placeholder="Rua / Avenida" required value={f.street} onChange={set("street")} />
        <div className="grid grid-cols-2 gap-3">
          <input className="input" placeholder="Número" required value={f.number} onChange={set("number")} />
          <input className="input" placeholder="Complemento" value={f.complement} onChange={set("complement")} />
        </div>
        <input className="input" placeholder="Bairro" required value={f.district} onChange={set("district")} />
        <div className="grid grid-cols-[1fr_5rem] gap-3">
          <input className="input" placeholder="Cidade" required value={f.city} onChange={set("city")} />
          <input className="input" placeholder="UF" maxLength={2} required value={f.uf} onChange={set("uf")} />
        </div>
        <textarea className="input" rows={2} placeholder="Observações (opcional)" value={f.notes} onChange={set("notes")} />
      </section>

      <section className="card sticky bottom-3 z-10 p-4 shadow-lg">
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between"><dt>Produtos ({itemCount})</dt><dd>{brl(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Entrega (motoboy)</dt>
            <dd>{shipping === undefined ? "informe o CEP" : shipping === null ? "a combinar" : brl(shipping)}</dd></div>
          <div className="flex justify-between border-t border-gold-100 pt-2 text-base font-semibold"><dt>Total</dt><dd>{brl(subtotal + (shipping ?? 0))}{shipping === null && " + frete"}</dd></div>
        </dl>
        {shipping === null && <p className="mt-2 text-xs text-ink/70">Fora de São Paulo capital, calculamos o frete pela sua região e te avisamos no WhatsApp antes do pagamento.</p>}
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <button className="btn-gold mt-3 w-full" disabled={pending || itemCount === 0}>{pending ? "Enviando…" : "Finalizar pedido"}</button>
      </section>
    </form>
  );
}
