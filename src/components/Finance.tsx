"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { brl } from "@/lib/orders";
import { CATEGORIES, CATEGORY_LABEL, currentMonth, expenseSummary, monthLabel, revenueSummary, shiftMonth, type Category, type Expense, type FinOrder } from "@/lib/finance";

const db = () => browserClient();
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const fmtDay = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const parseMoney = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "bad" }) {
  return (
    <div className="card p-3">
      <div className="text-xs uppercase tracking-wide text-ink/60">{label}</div>
      <div className={`mt-0.5 text-2xl font-bold tabular-nums ${tone === "bad" ? "text-red-700" : tone === "good" ? "text-emerald-700" : ""}`}>{value}</div>
      {hint && <div className="text-xs text-ink/60">{hint}</div>}
    </div>
  );
}

export default function Finance() {
  const [orders, setOrders] = useState<FinOrder[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [month, setMonth] = useState(currentMonth());
  const [error, setError] = useState<string>();
  const [form, setForm] = useState({ id: "", date: today(), description: "", category: "insumos" as Category, amount: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [o, e] = await Promise.all([
      db().from("orders").select("status,total,shipping,paid_at,created_at").limit(10000),
      db().from("expenses").select("*").order("spent_on", { ascending: false }).limit(5000),
    ]);
    if (o.error) { setError("Não foi possível carregar os pedidos."); return; }
    if (e.error) { setError("Não foi possível carregar os custos. A tabela de custos já foi criada no Supabase?"); return; }
    setError(undefined);
    setOrders((o.data ?? []) as FinOrder[]);
    setExpenses((e.data ?? []) as Expense[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const rev = useMemo(() => revenueSummary(orders, month), [orders, month]);
  const exp = useMemo(() => expenseSummary(expenses, month), [expenses, month]);
  const result = Math.round((rev.month - exp.month) * 100) / 100;
  const isCurrent = month === currentMonth();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseMoney(form.amount);
    if (!form.description.trim()) { setError("Descreva o custo."); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setError("Informe um valor maior que zero."); return; }
    setBusy(true); setError(undefined);
    const row = { spent_on: form.date, description: form.description.trim().slice(0, 200), category: form.category, amount };
    const { error: err } = form.id ? await db().from("expenses").update(row).eq("id", form.id) : await db().from("expenses").insert(row);
    setBusy(false);
    if (err) { setError("Não foi possível salvar o custo."); return; }
    setForm({ id: "", date: form.date, description: "", category: form.category, amount: "" });
    load();
  }
  async function remove(x: Expense) {
    if (!confirm(`Apagar "${x.description}" (${brl(x.amount)})?`)) return;
    const { error: err } = await db().from("expenses").delete().eq("id", x.id);
    if (err) setError("Não foi possível apagar."); else load();
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Faturado no total" value={brl(rev.total)} hint={`${rev.totalCount} pedidos pagos`} />
        <Stat label="A receber" value={brl(rev.pending)} hint={`${rev.pendingCount} aguardando pagamento`} />
      </div>

      <section className="card space-y-3 p-3">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Mês anterior" className="h-10 w-10 rounded-full border border-gold-300 text-xl" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
          <h2 className="font-serif text-xl font-semibold">{cap(monthLabel(month))}</h2>
          <button type="button" aria-label="Próximo mês" className="h-10 w-10 rounded-full border border-gold-300 text-xl disabled:opacity-30" disabled={isCurrent} onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Faturado no mês" value={brl(rev.month)} hint={`${rev.monthCount} pedidos · frete ${brl(rev.monthFreight)}`} />
          <Stat label="Custos do mês" value={brl(exp.month)} />
        </div>
        <Stat label="Resultado do mês" value={brl(result)} tone={result >= 0 ? "good" : "bad"} hint="faturado − custos" />
        {exp.month > 0 && (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {CATEGORIES.filter((c) => exp.byCategory[c] > 0).map((c) => <li key={c} className="flex justify-between"><span>{CATEGORY_LABEL[c]}</span><b className="tabular-nums">{brl(exp.byCategory[c])}</b></li>)}
          </ul>
        )}
      </section>

      <section className="card space-y-3 p-3">
        <h3 className="font-serif text-lg font-semibold">{form.id ? "Editar custo" : "Lançar custo"}</h3>
        <form onSubmit={save} className="space-y-2">
          <input className="input" placeholder="Descrição (ex.: pó de hibisco)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input className="input" inputMode="decimal" placeholder="Valor (R$)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^\d.,]/g, "") })} />
            <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select>
          <div className="flex gap-2">
            <button className="btn-gold flex-1 !py-2.5" disabled={busy}>{busy ? "Salvando…" : form.id ? "Salvar alterações" : "Adicionar custo"}</button>
            {form.id && <button type="button" className="rounded-full border border-gold-300 px-5" onClick={() => setForm({ id: "", date: today(), description: "", category: "insumos", amount: "" })}>Cancelar</button>}
          </div>
        </form>
      </section>

      <section className="space-y-2">
        <h3 className="font-serif text-lg font-semibold">Custos de {monthLabel(month)}</h3>
        {exp.items.length === 0 && <p className="card p-4 text-center text-sm text-ink/70">Nenhum custo lançado neste mês.</p>}
        <ul className="space-y-2">
          {exp.items.map((x) => (
            <li key={x.id} className="card flex items-center gap-3 p-3 text-sm">
              <div className="min-w-0 flex-1"><b className="block">{x.description}</b><span className="text-xs text-ink/60">{fmtDay(x.spent_on)} · {CATEGORY_LABEL[x.category]}</span></div>
              <b className="tabular-nums">{brl(x.amount)}</b>
              <button className="text-xs underline" onClick={() => { setForm({ id: x.id, date: x.spent_on, description: x.description, category: x.category, amount: String(x.amount).replace(".", ",") }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>editar</button>
              <button className="text-xs text-red-700 underline" onClick={() => remove(x)}>apagar</button>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-xs text-ink/60">Faturado = pedidos de &quot;Pago&quot; em diante, contados pelo mês do pagamento, já com desconto e frete. Visão simples de caixa; não é contabilidade.</p>
    </div>
  );
}
