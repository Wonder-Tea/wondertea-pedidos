"use client";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { nextQty, quoteCart, shippingFor } from "@/lib/pricing";
import { submitOrder } from "@/app/actions";
import { sessionId, track } from "@/lib/funnel";
import Stepper from "./Stepper";
import StepChoose, { type Cart, type Kind, type Tab, type Zoom } from "./order/StepChoose";
import StepReview from "./order/StepReview";
import StepDelivery, { type Fields } from "./order/StepDelivery";
import { brl } from "./order/ui";
import PendingOrderBanner from "./PendingOrderBanner";

const CART_KEY = "wt-cart-v2", FORM_KEY = "wt-form-v1";
const EMPTY_CART: Cart = { trios: {}, box3: {}, box6: {} };
const EMPTY_FORM: Fields = { name: "", phone: "", cep: "", street: "", number: "", complement: "", district: "", city: "", uf: "", notes: "" };
const read = <T,>(store: Storage, key: string): T | null => { try { const v = store.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; } };
const write = (store: Storage, key: string, v: unknown) => { try { store.setItem(key, JSON.stringify(v)); } catch { /* ignora */ } };

export default function OrderForm() {
  const [step, setStep] = useState(1);
  const [tab, setTab] = useState<Tab>("box3");
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [f, setF] = useState<Fields>(EMPTY_FORM);
  const [pickup, setPickup] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  const [cepMsg, setCepMsg] = useState<string>();
  const [zoom, setZoom] = useState<Zoom>(null);
  const [pending, start] = useTransition();

  const quote = useMemo(() => quoteCart(cart), [cart]);
  const valid = quote.ok;
  const subtotal = quote.ok ? quote.subtotal : 0;
  const itemCount = [cart.trios, cart.box3, cart.box6].flatMap((m) => Object.values(m)).reduce((a, b) => a + b, 0);
  const shipping = pickup ? 0 : f.city && f.uf ? shippingFor(f.city, f.uf) : undefined;

  // Recupera carrinho/dados e abre no passo indicado pelo endereço (#passo-N), se o carrinho permitir.
  useEffect(() => {
    const saved = read<Cart>(localStorage, CART_KEY);
    const savedForm = read<Fields & { pickup?: boolean }>(sessionStorage, FORM_KEY);
    if (saved) setCart({ ...EMPTY_CART, ...saved });
    if (savedForm) { const { pickup: p, ...rest } = savedForm; setF({ ...EMPTY_FORM, ...rest }); setPickup(p === true); }
    const m = /^#passo-([23])$/.exec(location.hash);
    const ok = saved ? quoteCart({ ...EMPTY_CART, ...saved }).ok : false;
    const start = m && ok ? Number(m[1]) : 1;
    history.replaceState({ wtStep: start }, "", start === 1 ? location.pathname + location.search : `#passo-${start}`);
    setStep(start);
    sessionId();
    setReady(true);
  }, []);

  useEffect(() => { if (ready) write(localStorage, CART_KEY, cart); }, [cart, ready]);
  useEffect(() => { if (ready) write(sessionStorage, FORM_KEY, { ...f, pickup }); }, [f, pickup, ready]);

  // Botão voltar/avançar do navegador percorre os passos.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => setStep(Math.min(3, Math.max(1, Number(e.state?.wtStep ?? 1))));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => { if (ready && step > 1 && !valid) { history.replaceState({ wtStep: 1 }, "", location.pathname); setStep(1); } }, [ready, step, valid]);

  // Funil: uma contagem por visita e etapa.
  const [covered, setCovered] = useState(true);
  const [arrive, setArrive] = useState(false);
  useEffect(() => {
    setCovered(document.documentElement.dataset.cover === "on");
    const off = () => { setCovered(false); setArrive(true); setTimeout(() => setArrive(false), 3000); };
    window.addEventListener("wt-cover-done", off);
    return () => window.removeEventListener("wt-cover-done", off);
  }, []);
  useEffect(() => { if (ready && !covered) track(`step_${step}` as "step_1" | "step_2" | "step_3"); }, [ready, covered, step]);
  useEffect(() => { if (ready && itemCount > 0) track("cart"); }, [ready, itemCount]);

  const go = useCallback((n: number) => {
    if (n === step) return;
    history.pushState({ wtStep: n }, "", n === 1 ? location.pathname + location.search : `#passo-${n}`);
    setStep(n);
    window.scrollTo({ top: 0 });
  }, [step]);

  const bump = (kind: Kind, id: string, dir: 1 | -1) => setCart((c) => {
    const n = nextQty(kind, c[kind][id] ?? 0, dir);
    const next = { ...c[kind] };
    if (n > 0) next[id] = n; else delete next[id];
    return { ...c, [kind]: next };
  });

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  async function lookupCep(raw: string) {
    const cep = raw.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setCepMsg("Buscando endereço…");
    try {
      const j = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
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
      const res = await submitOrder({ cart, name: f.name, phone: f.phone, cep: f.cep, street: f.street, number: f.number, complement: f.complement, district: f.district, city: f.city, uf: f.uf, notes: f.notes, pickup, sessionId: sessionId() });
      if (res?.error) setError(res.error);
    });
  }

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  const shippingLabel = shipping === null ? " + frete" : shipping ? "" : "";
  const total = subtotal + (shipping ?? 0);

  return (
    <div className={`mx-auto max-w-2xl ${arrive ? "arrive" : ""}`}>
      <div aria-hidden className="aurora" />
      <header className={`mx-3 text-center ${step === 1 ? "px-5 pb-3 pt-9" : "px-4 pb-1 pt-5"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-clean.png" alt="Wonder Tea — chás artesanais" className={`mx-auto h-auto ${step === 1 ? "w-[250px] max-w-[80%]" : "w-[120px]"}`} />
        {step === 1 && <p className="mt-[18px] font-serif text-[21px] leading-snug text-gold-700">Uma nova experiência de tomar chá.</p>}
        {step === 1 && <p role="note" className="mt-3 text-[14.5px] font-semibold leading-snug text-red-700">Recesso: pedidos feitos a partir do dia 17 de Dezembro serão entregues a partir do dia 07 de Janeiro</p>}
      </header>
      <nav aria-label="Passos do pedido" className="glass sticky z-20 mx-3 mt-3.5 rounded-3xl px-3.5 pb-2.5 pt-3" style={{ top: "max(12px, env(safe-area-inset-top, 0px))" }}>
        <Stepper step={step} onGo={go} />
      </nav>

      <main className="px-4 pb-32 pt-4">
        {step === 1 && <PendingOrderBanner />}
        {step === 1 && <StepChoose tab={tab} setTab={setTab} cart={cart} onBump={bump} onZoom={setZoom} />}
        {step === 2 && <StepReview quote={quote} onBump={bump} onBack={() => go(1)} />}
        {step === 3 && quote.ok && <StepDelivery f={f} set={set} cepMsg={cepMsg} onCep={lookupCep} lines={quote.lines} subtotal={subtotal} shipping={shipping} pickup={pickup} setPickup={setPickup} onSubmit={submit} />}
        {error && step === 3 && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gold-100 bg-white shadow-[0_-4px_12px_rgb(0_0_0/0.05)]">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 pt-2.5" style={{ paddingBottom: "calc(0.65rem + env(safe-area-inset-bottom, 0px))" }}>
          {step === 1 && (<>
            <div className="min-w-0 flex-1 leading-tight"><b className="text-[17px] tabular-nums">{brl(subtotal)}</b><div className="text-[13px] text-ink/70">{itemCount} {itemCount === 1 ? "item" : "itens"}</div></div>
            <button type="button" className="btn-gold whitespace-nowrap" disabled={itemCount === 0 || !valid} onClick={() => go(2)}>Revisar pedido</button>
          </>)}
          {step === 2 && <button type="button" className="btn-gold w-full" disabled={!valid} onClick={() => go(3)}>Continuar</button>}
          {step === 3 && (<>
            <div className="min-w-0 flex-1 leading-tight"><b className="text-[17px] tabular-nums">{brl(total)}{shippingLabel}</b><div className="text-[13px] text-ink/70">{pickup ? "entrega em mãos, sem frete" : shipping === undefined ? "frete após o CEP" : shipping === null ? "frete a combinar" : "com entrega"}</div></div>
            <button type="submit" form="order-form" className="btn-gold whitespace-nowrap" disabled={pending}>{pending ? "Enviando…" : "Finalizar e pagar com PIX"}</button>
          </>)}
        </div>
      </div>

      {zoom && (
        <div role="dialog" aria-label="Foto ampliada" className="fixed inset-0 z-30 grid place-items-center bg-black/80 p-4" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom.src} alt={zoom.alt} className="max-h-[85vh] max-w-full rounded-2xl bg-white object-contain" />
          <button type="button" aria-label="Fechar" className="absolute right-4 top-4 h-10 w-10 rounded-full bg-white text-xl" onClick={() => setZoom(null)}>×</button>
        </div>
      )}
    </div>
  );
}
