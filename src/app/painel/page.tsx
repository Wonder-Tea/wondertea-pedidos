"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { NEXT_ACTION, STATUS_LABEL, addressLine, brl, fmtDate, isShippingToArrange, itemDetail, needsManualShipping, orderMessage, orderToCart, productionSummary, waLink, type Order, type Status } from "@/lib/orders";
import EditOrder from "@/components/EditOrder";
import EditCustomer from "@/components/EditCustomer";
import Finance from "@/components/Finance";
import { setOrderShipping, testTelegram } from "@/app/painel/actions";
import Welcome, { type Quick } from "@/components/Welcome";

type Filter = "ativos" | Status | "frete";

const db = () => browserClient();
const FILTERS: { id: Filter; label: string }[] = [
  { id: "ativos", label: "Em andamento" }, { id: "frete", label: "Frete a combinar" }, { id: "aguardando_pagamento", label: "Aguardando pgto" }, { id: "pago", label: "Pagos" },
  { id: "em_producao", label: "Em produção" }, { id: "pronto", label: "Prontos" }, { id: "entregue", label: "Entregues" }, { id: "cancelado", label: "Cancelados" },
];
const BADGE: Record<Status, string> = {
  aguardando_pagamento: "bg-amber-100 text-amber-800", pago: "bg-emerald-100 text-emerald-800", em_producao: "bg-sky-100 text-sky-800",
  pronto: "bg-violet-100 text-violet-800", entregue: "bg-neutral-200 text-neutral-700", cancelado: "bg-red-100 text-red-800",
};

/** Frete combinado à mão (regiões fora de SP capital) + envio do pedido fechado por WhatsApp. */
function ShippingBox({ o, onSaved }: { o: Order; onSaved: () => void }) {
  const [text, setText] = useState(o.shipping_pending || o.shipping == null ? "" : String(o.shipping).replace(".", ","));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>();
  const closed = ["entregue", "cancelado"].includes(o.status);
  if (closed || !needsManualShipping(o)) return null;
  async function save() {
    const v = Number(text.replace(",", "."));
    if (text.trim() === "" || !Number.isFinite(v)) { setMsg("Digite o valor do frete."); return; }
    setBusy(true); setMsg(undefined);
    const { data } = await db().auth.getSession();
    const r = await setOrderShipping(data.session?.access_token ?? "", o.id, v);
    setBusy(false);
    if (!r.ok) { setMsg(r.error); return; }
    setMsg(`Frete salvo. Novo total: ${brl(r.total)}.`);
    onSaved();
  }
  return (
    <div className="space-y-2 rounded-xl bg-gold-50 p-3">
      <b className="block">Frete combinado ({o.city}/{o.uf})</b>
      <div className="flex gap-2">
        <input className="input !py-2" inputMode="decimal" placeholder="Ex.: 25" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ""))} />
        <button className="btn-gold !px-5 !py-2" disabled={busy} onClick={save}>{busy ? "Salvando…" : "Salvar frete"}</button>
      </div>
      {msg && <p role="status" className="text-xs">{msg}</p>}
      {o.shipping_pending
        ? <p className="text-xs text-ink/70">Depois de salvar o frete, aparece o botão para enviar o pedido ao WhatsApp da cliente.</p>
        : <a className="btn-gold block !py-2 text-center" href={waLink(o.customer_phone, orderMessage(o))} target="_blank" rel="noreferrer">Enviar pedido ao WhatsApp da cliente</a>}
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [err, setErr] = useState<string>(); const [busy, setBusy] = useState(false);
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Wonder Tea" className="mx-auto w-44 mix-blend-multiply" />
      <h1 className="mt-6 text-center font-serif text-2xl font-semibold">Painel de pedidos</h1>
      <form className="mt-6 space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr(undefined);
        const { error } = await db().auth.signInWithPassword({ email, password });
        if (error) setErr("E-mail ou senha incorretos."); setBusy(false);
      }}>
        <input className="input" type="email" placeholder="E-mail" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="Senha" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <button className="btn-gold w-full" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}

export default function Painel() {
  const [session, setSession] = useState<"loading" | "in" | "out">("loading");
  useEffect(() => {
    const c = db();
    c.auth.getSession().then(({ data }) => setSession(data.session ? "in" : "out"));
    const { data: sub } = c.auth.onAuthStateChange((_e, s) => setSession(s ? "in" : "out"));
    return () => sub.subscription.unsubscribe();
  }, []);
  if (session === "loading") return <main className="p-8 text-center text-sm">Carregando…</main>;
  if (session === "out") return <Login />;
  return <Orders />;
}

function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<Filter>("ativos");
  const [view, setView] = useState<"pedidos" | "producao" | "funil" | "financas">("pedidos");
  const [open, setOpen] = useState<string>();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sound, setSound] = useState(false);
  const [editing, setEditing] = useState<Order>();
  const [editingCustomer, setEditingCustomer] = useState<Order>();
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const known = useRef<Set<string> | null>(null);
  const soundRef = useRef(false); soundRef.current = sound;
  const audio = useRef<AudioContext | null>(null);

  const beep = useCallback(() => {
    const ctx = audio.current; if (!ctx) return;
    [880, 1175].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.18; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.start(t); o.stop(t + 0.3); });
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await db().from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(300);
    if (error) { setError("Não foi possível carregar os pedidos."); return; }
    setError(undefined);
    const list = (data ?? []) as Order[];
    if (known.current && soundRef.current && list.some((o) => !known.current!.has(o.id))) beep();
    known.current = new Set(list.map((o) => o.id));
    setOrders(list);
  }, [beep]);

  useEffect(() => {
    load();
    const ch = db().channel("orders").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load()).subscribe();
    const poll = setInterval(load, 30000); // reserva caso o tempo real caia
    return () => { db().removeChannel(ch); clearInterval(poll); };
  }, [load]);

  const visible = useMemo(() => orders.filter((o) => filter === "ativos" ? !["entregue", "cancelado"].includes(o.status) : filter === "frete" ? isShippingToArrange(o) : o.status === filter), [orders, filter]);
  const summary = useMemo(() => productionSummary(orders), [orders]);
  const counts = useMemo<Record<string, number>>(() => ({ ...orders.reduce<Record<string, number>>((m, o) => ({ ...m, [o.status]: (m[o.status] ?? 0) + 1 }), {}), frete: orders.filter(isShippingToArrange).length }), [orders]);

  async function setStatus(o: Order, to: Status) {
    const patch: Record<string, unknown> = { status: to };
    if (to === "pago") patch.paid_at = new Date().toISOString();
    const { error } = await db().from("orders").update(patch).eq("id", o.id);
    if (error) setError("Não foi possível atualizar o pedido."); else load();
  }
  async function toggleItem(itemId: string, produced: boolean) {
    const { error } = await db().from("order_items").update({ produced }).eq("id", itemId);
    if (error) { setError("Não foi possível atualizar o item."); return; }
    await load();
  }
  const toggleSel = (id: string) => setSel((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const printIds = (ids: string[]) => window.open(`/painel/imprimir?ids=${ids.join(",")}`, "_blank");

  const printTags = (ids: string[]) => window.open(`/painel/imprimir-etiqueta?ids=${ids.join(",")}`, "_blank");

  return (
    <main className="mx-auto max-w-3xl px-3 pb-24 pt-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h1 className="min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Wonder Tea — painel de pedidos" className="h-10 w-auto max-w-full mix-blend-multiply" />
        </h1>
        <div className="flex flex-wrap justify-end gap-2 text-sm">
          <button className={`rounded-full border px-3 py-2 ${sound ? "border-gold-500 bg-gold-50" : "border-gold-100 bg-white"}`}
            onClick={() => { if (!audio.current) audio.current = new AudioContext(); setSound((s) => { if (!s) setTimeout(beep, 50); return !s; }); }}>{sound ? "🔔 Som ligado" : "🔕 Som desligado"}</button>
          <button className="rounded-full border border-gold-100 bg-white px-3 py-2" onClick={async () => {
            const { data } = await db().auth.getSession();
            const r = await testTelegram(data.session?.access_token ?? "");
            setNotice(r.ok ? "Mensagem de teste enviada ao Telegram. Confira o grupo." : `Telegram não enviou: ${r.error}`);
          }}>Testar Telegram</button>
          <button className="rounded-full border border-gold-100 bg-white px-3 py-2" onClick={() => db().auth.signOut()}>Sair</button>
        </div>
      </header>

      <button className="btn-gold mb-3 w-full !py-3" onClick={() => setCreating(true)}>+ Novo pedido (fora do site)</button>
      {notice && <p role="status" className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice} <button className="underline" onClick={() => setNotice(undefined)}>ok</button></p>}

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["pedidos", "producao", "funil", "financas"] as const).map((v) => (
          <button key={v} onClick={() => setView(v)} className={`rounded-xl border px-1 py-3 text-sm font-semibold ${view === v ? "border-gold-500 bg-gold-50" : "border-gold-100 bg-white"}`}>
            {v === "pedidos" ? "Pedidos" : v === "producao" ? `A produzir (${summary.reduce((s, x) => s + x.qty, 0)})` : v === "funil" ? "Funil" : "Finanças"}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {view === "financas" ? <Finance /> : view === "funil" ? <Funnel /> : view === "producao" ? (
        <section className="card p-4">
          <h2 className="font-serif text-xl font-semibold">O que falta produzir</h2>
          <p className="mb-3 text-sm text-ink/70">Soma dos pedidos <b>pagos</b> e <b>em produção</b>, já abrindo as caixas por sabor.</p>
          {summary.length === 0 ? <p className="text-sm">Nada pendente. 🎉</p> : (
            <ul className="divide-y divide-gold-100">
              {summary.map((s) => (<li key={s.id} className="flex items-center justify-between gap-3 py-3"><span className="text-sm"><b>{s.shape}</b><br />{s.name}</span><span className="text-2xl font-semibold tabular-nums">{s.qty}</span></li>))}
            </ul>
          )}
        </section>
      ) : (
        <>
          <Welcome orders={orders} active={filter} onQuick={(q: Quick) => { setFilter(q); setTimeout(() => document.getElementById("lista-pedidos")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} />
          <div id="lista-pedidos" className="-mx-3 mb-3 flex scroll-mt-2 gap-2 overflow-x-auto px-3 pb-1">
            {FILTERS.map((f) => (
              <button key={f.id} onClick={() => setFilter(f.id)} className={`shrink-0 rounded-full border px-3 py-2 text-sm ${filter === f.id ? "border-gold-500 bg-gold-50 font-semibold" : "border-gold-100 bg-white"}`}>
                {f.label}{f.id !== "ativos" && counts[f.id] ? ` (${counts[f.id]})` : ""}
              </button>
            ))}
          </div>
          {sel.size > 0 && (
            <div className="sticky top-2 z-10 mb-3 flex items-center justify-between rounded-xl bg-white p-3 shadow">
              <span className="text-sm">{sel.size} selecionado(s)</span>
              <div className="flex gap-2"><button className="rounded-full border border-gold-100 px-3 py-2 text-sm" onClick={() => setSel(new Set())}>Limpar</button>
                <button className="btn-gold !px-4 !py-2 text-sm" onClick={() => printIds([...sel])}>Imprimir</button>
                <button className="rounded-full border border-gold-300 px-3 py-2 text-sm" onClick={() => printTags([...sel])}>Etiquetas</button></div>
            </div>
          )}
          {visible.length === 0 && <p className="card p-6 text-center text-sm">Nenhum pedido aqui.</p>}
          <ul className="space-y-3">
            {visible.map((o) => {
              const isOpen = open === o.id; const next = NEXT_ACTION[o.status];
              const done = o.order_items.filter((i) => i.produced).length;
              return (
                <li key={o.id} className="card p-3">
                  <div className="flex items-start gap-3">
                    <input type="checkbox" aria-label="selecionar" className="mt-1.5 h-5 w-5" checked={sel.has(o.id)} onChange={() => toggleSel(o.id)} />
                    <button className="flex-1 text-left" onClick={() => setOpen(isOpen ? undefined : o.id)}>
                      <div className="flex flex-wrap items-center gap-2">
                        <b>#{o.number}</b><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                        {o.pickup && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800">entrega em mãos</span>}
                        {o.shipping_pending && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-800">frete a combinar</span>}
                      </div>
                      <div className="mt-1 text-sm">{o.customer_name} · {o.city}/{o.uf}</div>
                      <div className="text-xs text-ink/70">{fmtDate(o.created_at)} · {brl(o.total)} · {done}/{o.order_items.length} itens produzidos</div>
                    </button>
                  </div>
                  {isOpen && (
                    <div className="mt-3 space-y-3 border-t border-gold-100 pt-3 text-sm">
                      <ul className="space-y-2">
                        {o.order_items.map((i) => (
                          <li key={i.id}>
                            <label className="flex items-start gap-3">
                              <input type="checkbox" className="mt-0.5 h-5 w-5" checked={i.produced} onChange={(e) => toggleItem(i.id, e.target.checked)} />
                              <span className={i.produced ? "text-ink/50 line-through" : ""}><b>{i.quantity}×</b> {i.label}
                                {itemDetail(i, i.quantity) && <span className="block text-xs">{itemDetail(i, i.quantity)}</span>}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                      <p><b>Entrega:</b> {addressLine(o)}</p>
                      <p><b>Contato:</b> <a className="text-gold-700 underline" href={waLink(o.customer_phone, `Olá, ${o.customer_name.split(" ")[0]}! Aqui é da Wonder Tea sobre o seu pedido #${o.number}.`)} target="_blank" rel="noreferrer">{o.customer_phone}</a></p>
                      {o.notes && <p><b>Obs.:</b> {o.notes}</p>}
                      <p><b>Total:</b> {brl(o.total)}{Number(o.discount ?? 0) > 0 && ` (desconto de ${brl(Number(o.discount))})`}{o.pickup ? " (entrega em mãos, sem frete)" : o.shipping_pending ? " + frete a combinar" : ` (frete ${brl(o.shipping ?? 0)})`}</p>
                      <ShippingBox key={o.id + String(o.shipping) + o.shipping_pending} o={o} onSaved={load} />
                      {!o.pickup && !o.shipping_pending && !needsManualShipping(o) && o.status === "aguardando_pagamento" && (
                        <a className="block rounded-full border border-gold-300 px-4 py-2 text-center" href={waLink(o.customer_phone, orderMessage(o))} target="_blank" rel="noreferrer">Enviar pedido ao WhatsApp da cliente</a>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {o.status === "aguardando_pagamento" && (orderToCart(o.order_items).unknown.length
                          ? <span className="self-center text-xs text-ink/60">Pedido antigo: itens fora do catálogo atual, não editável.</span>
                          : <button className="rounded-full border border-gold-300 px-4 py-2" onClick={() => setEditing(o)}>Editar pedido</button>)}
                        <button className="rounded-full border border-gold-300 px-4 py-2" onClick={() => setEditingCustomer(o)}>Dados da cliente</button>
                        {next && <button className="btn-gold !py-2" onClick={() => setStatus(o, next.to)}>{next.label}</button>}
                        <button className="rounded-full border border-gold-300 px-4 py-2" onClick={() => printIds([o.id])}>Imprimir</button>
                        <button className="rounded-full border border-gold-300 px-4 py-2" onClick={() => printTags([o.id])}>Etiqueta</button>
                        {!["entregue", "cancelado"].includes(o.status) && <button className="rounded-full border border-red-200 px-4 py-2 text-red-700" onClick={() => confirm(`Cancelar o pedido #${o.number}?`) && setStatus(o, "cancelado")}>Cancelar</button>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {creating && <EditOrder onClose={() => setCreating(false)} onSaved={(m, st) => { setCreating(false); setNotice(m); setView("pedidos"); setFilter(st === "entregue" ? "entregue" : st === "pago" ? "pago" : "ativos"); load(); }} />}
      {editingCustomer && <EditCustomer key={editingCustomer.id} order={editingCustomer} onClose={() => setEditingCustomer(undefined)} onSaved={(m) => { setEditingCustomer(undefined); setNotice(m); load(); }} />}
      {editing && <EditOrder key={editing.id} order={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); load(); }} />}
    </main>
  );
}

const STEPS: { id: string; label: string; hint: string }[] = [
  { id: "cover", label: "Viram a capa", hint: "visitas (inclui alguns robôs)" },
  { id: "start", label: "Tocaram em Começar meu pedido", hint: "saíram da capa" },
  { id: "step_1", label: "Chegaram à escolha dos chás", hint: "passo 1" },
  { id: "cart", label: "Montaram o carrinho", hint: "adicionaram ao menos 1 item" },
  { id: "step_2", label: "Chegaram à revisão", hint: "passo 2" },
  { id: "step_3", label: "Chegaram aos dados e entrega", hint: "passo 3" },
  { id: "submitted", label: "Finalizaram o pedido", hint: "pedido criado" },
];
const RANGES = [{ id: "today", label: "Hoje" }, { id: "7", label: "7 dias" }, { id: "30", label: "30 dias" }] as const;

function Funnel() {
  const [range, setRange] = useState<"today" | "7" | "30">("7");
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [err, setErr] = useState<string>();

  useEffect(() => {
    (async () => {
      const since = new Date();
      if (range === "today") since.setHours(0, 0, 0, 0); else { since.setDate(since.getDate() - Number(range)); }
      const { data, error } = await db().from("funnel_events").select("event").gte("created_at", since.toISOString()).limit(20000);
      if (error) { setErr("Não foi possível carregar o funil. A migração 0002 foi aplicada?"); return; }
      setErr(undefined);
      const c: Record<string, number> = {};
      (data ?? []).forEach((r: { event: string }) => { c[r.event] = (c[r.event] ?? 0) + 1; });
      setCounts(c);
    })();
  }, [range]);

  const top = counts?.cover || counts?.step_1 || 0;
  return (
    <section className="card p-4">
      <h2 className="font-serif text-xl font-semibold">Funil do formulário</h2>
      <p className="mb-3 text-sm text-ink/70">Quantas pessoas chegam em cada etapa. Cada pessoa conta uma vez por visita.</p>
      <div className="mb-4 flex gap-2">
        {RANGES.map((r) => <button key={r.id} onClick={() => setRange(r.id)} className={`rounded-full border px-3 py-2 text-sm ${range === r.id ? "border-gold-500 bg-gold-50 font-semibold" : "border-gold-100 bg-white"}`}>{r.label}</button>)}
      </div>
      {err && <p role="alert" className="text-sm text-red-800">{err}</p>}
      {!err && !counts && <p className="text-sm">Carregando…</p>}
      {counts && (
        <ul className="space-y-3">
          {STEPS.map((s, i) => {
            const n = counts[s.id] ?? 0, prev = i === 0 ? n : counts[STEPS[i - 1].id] ?? 0;
            const ofTop = top ? Math.round((n / top) * 100) : 0, ofPrev = prev ? Math.round((n / prev) * 100) : 0;
            return (
              <li key={s.id}>
                <div className="flex items-baseline justify-between gap-3"><span className="text-sm"><b>{s.label}</b><span className="block text-xs text-ink/60">{s.hint}</span></span><span className="text-xl font-semibold tabular-nums">{n}</span></div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-gold-100"><div className="h-full rounded-full bg-gold-600" style={{ width: `${Math.min(100, ofTop)}%` }} /></div>
                {i > 0 && <p className="mt-0.5 text-xs text-ink/60">{ofPrev}% da etapa anterior · {ofTop}% do total</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
