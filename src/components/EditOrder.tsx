"use client";
import { useMemo, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { createStaffOrder, editOrder } from "@/app/painel/actions";
import { COLLECTIONS, PRICES, TRIOS, trioShort } from "@/lib/catalog";
import { discountAmount, quoteCart, shippingFor } from "@/lib/pricing";
import { brl, orderToCart, todaySP, type Order } from "@/lib/orders";
import { QtyControl } from "@/components/order/ui";

type Cart = ReturnType<typeof orderToCart>["cart"];
type Kind = keyof Cart;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const KIND_LABEL: Record<Kind, string> = { trios: "Trio", box3: "Caixa de 3", box6: "Caixa de 6" };

function lineName(k: Kind, id: string) {
  if (k === "trios") { const t = TRIOS.find((x) => x.id === id); return `Trio · ${t ? cap(trioShort(t)) : id}`; }
  return `${KIND_LABEL[k]} · ${COLLECTIONS.find((c) => c.id === id)?.name ?? id}`;
}
const unitPrice = (k: Kind) => (k === "trios" ? PRICES.trio : PRICES[k]);

const EMPTY = { name: "", phone: "", cep: "", street: "", number: "", complement: "", district: "", city: "", uf: "SP", notes: "" };

/** Edita um pedido existente (`order`) ou, sem `order`, cria um pedido novo feito fora do site. */
export default function EditOrder({ order, onClose, onSaved }: { order?: Order; onClose: () => void; onSaved: (msg?: string, status?: string) => void }) {
  const [status, setStatus] = useState<"aguardando_pagamento" | "pago" | "entregue">("aguardando_pagamento");
  const [orderDate, setOrderDate] = useState(todaySP());
  const [dType, setDType] = useState<"percent" | "amount">("percent");
  const [dText, setDText] = useState("");
  const [totalText, setTotalText] = useState("");
  const [pickup, setPickup] = useState(false);
  const [cart, setCart] = useState<Cart>(() => (order ? orderToCart(order.order_items).cart : { trios: {}, box3: {}, box6: {} }));
  const [f, setF] = useState(order ? { name: order.customer_name, phone: order.customer_phone, cep: order.cep, street: order.street, number: order.address_number, complement: order.complement ?? "", district: order.district, city: order.city, uf: order.uf, notes: order.notes ?? "" } : EMPTY);
  const [addKind, setAddKind] = useState<Kind>("box3");
  const [addId, setAddId] = useState(COLLECTIONS[0].id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const [cepMsg, setCepMsg] = useState<string>();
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

  const bump = (k: Kind, id: string, d: 1 | -1) => setCart((c) => ({ ...c, [k]: { ...c[k], [id]: Math.max(0, (c[k][id] ?? 0) + d) } }));
  const options = addKind === "trios" ? TRIOS.map((t) => ({ id: t.id, label: cap(trioShort(t)) })) : COLLECTIONS.map((c) => ({ id: c.id, label: c.name }));
  const lines = (Object.keys(cart) as Kind[]).flatMap((k) => Object.entries(cart[k]).map(([id, q]) => ({ k, id, q })));
  const [freteText, setFreteText] = useState("");
  const freteManual = freteText.trim() === "" ? undefined : Number(freteText.replace(",", "."));
  const keepManual = !!order && !order.shipping_pending && order.shipping != null && shippingFor(order.city, order.uf) === null;
  const auto = shippingFor(f.city, f.uf);
  const shipping = (order ? order.pickup === true : pickup) ? 0 : auto ?? (order ? (keepManual ? Number(order.shipping) : null) : Number.isFinite(freteManual) ? (freteManual as number | undefined) ?? null : null);
  const preview = useMemo(() => { const q = quoteCart(cart); return q.ok ? q.subtotal : 0; }, [cart]);
  const customTotal = !order && totalText.trim() !== "" && Number.isFinite(Number(totalText.replace(",", "."))) ? Number(totalText.replace(",", ".")) : undefined;
  const dValue = Number(dText.replace(",", ".")) || 0;
  const discount = order ? Math.min(Number(order.discount ?? 0), preview) : discountAmount(preview, { type: dType, value: dValue });

  async function save() {
    setBusy(true); setErr(undefined);
    const { data } = await browserClient().auth.getSession();
    const body = { cart, name: f.name, phone: f.phone, cep: f.cep, street: f.street, number: f.number, complement: f.complement, district: f.district, city: f.city, uf: f.uf, notes: f.notes };
    const token = data.session?.access_token ?? "";
    const r = order ? await editOrder(token, { orderId: order.id, ...body }) : await createStaffOrder(token, { ...body, status, orderDate, discount: dValue > 0 ? { type: dType, value: dValue } : undefined, customTotal, pickup, manualShipping: auto === null && freteManual !== undefined && Number.isFinite(freteManual) ? freteManual : undefined });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    onSaved(order ? undefined : `Pedido #${(r as { number: number }).number} criado. Total ${brl(r.total)}${shipping === null ? " + frete a combinar" : ""}.`, status);
  }

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-black/40 p-3" role="dialog" aria-modal="true" aria-label={order ? `Editar pedido #${order.number}` : "Novo pedido"}>
      <div className="mx-auto max-w-lg space-y-4 rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between"><h2 className="font-serif text-xl font-bold">{order ? `Editar pedido #${order.number}` : "Novo pedido"}</h2><button className="text-sm underline" onClick={onClose}>Fechar</button></div>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase text-ink/60">Itens</h3>
          {lines.length === 0 && <p className="text-sm text-ink/60">Nenhum item. Adicione abaixo.</p>}
          {lines.map(({ k, id, q }) => (
            <div key={k + id} className={`flex items-center justify-between gap-2 rounded-xl border border-gold-100 p-2 ${q === 0 ? "opacity-50" : ""}`}>
              <div className="min-w-0 text-sm"><b className="block">{lineName(k, id)}</b><span className="text-xs text-ink/60">{brl(unitPrice(k))} cada{q === 0 ? " · será removido" : ""}</span></div>
              <QtyControl value={q} onMinus={() => bump(k, id, -1)} onPlus={() => bump(k, id, 1)} />
            </div>
          ))}
          <div className="rounded-xl bg-gold-50 p-2">
            <p className="mb-1 text-xs font-semibold">Adicionar item</p>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <select className="input !py-2" value={addKind} onChange={(e) => { const k = e.target.value as Kind; setAddKind(k); setAddId(k === "trios" ? TRIOS[0].id : COLLECTIONS[0].id); }}>
                {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </select>
              <button type="button" className="row-span-2 self-stretch rounded-2xl border border-gold-300 bg-white px-4 text-sm" onClick={() => bump(addKind, addId, 1)}>Adicionar</button>
              <select className="input !py-2" value={addId} onChange={(e) => setAddId(e.target.value)}>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase text-ink/60">Cliente e entrega</h3>
          <input className="input" placeholder="Nome" value={f.name} onChange={set("name")} />
          <input className="input" placeholder="WhatsApp" inputMode="tel" value={f.phone} onChange={set("phone")} />
          <div className="grid grid-cols-2 gap-2"><input className="input" placeholder="CEP" inputMode="numeric" autoComplete="postal-code" value={f.cep} onChange={(e) => { set("cep")(e); lookupCep(e.target.value); }} /><input className="input" placeholder="Número" value={f.number} onChange={set("number")} /></div>
          {cepMsg && <p className="text-sm text-ink/70">{cepMsg}</p>}
          <input className="input" placeholder="Rua" value={f.street} onChange={set("street")} />
          <input className="input" placeholder="Complemento" value={f.complement} onChange={set("complement")} />
          <input className="input" placeholder="Bairro" value={f.district} onChange={set("district")} />
          <div className="grid grid-cols-[1fr_5rem] gap-2"><input className="input" placeholder="Cidade" value={f.city} onChange={set("city")} /><input className="input" placeholder="UF" maxLength={2} value={f.uf} onChange={set("uf")} /></div>
          <textarea className="input" rows={2} placeholder="Observações" value={f.notes} onChange={set("notes")} />
        </section>

        {!order && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-gold-100 p-3 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={pickup} onChange={(e) => setPickup(e.target.checked)} />
            <span><b>Entrega em mãos (sem frete)</b></span>
          </label>
        )}

        {!order && !pickup && auto === null && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold uppercase text-ink/60">Frete combinado (fora de São Paulo capital)</h3>
            <input className="input" inputMode="decimal" placeholder="Ex.: 25 (vazio se não combinou)" value={freteText} onChange={(e) => setFreteText(e.target.value.replace(/[^\d.,]/g, ""))} />
          </section>
        )}

        {!order && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold uppercase text-ink/60">Desconto (só sobre os produtos)</h3>
            <div className="flex gap-2">
              <div className="flex shrink-0 overflow-hidden rounded-xl border border-gold-100 text-sm" role="group" aria-label="Tipo de desconto">
                {([["percent", "%"], ["amount", "R$"]] as const).map(([t, l]) => <button key={t} type="button" aria-pressed={dType === t} onClick={() => setDType(t)} className={`px-4 py-3 font-semibold ${dType === t ? "bg-gold-100" : "bg-white"}`}>{l}</button>)}
              </div>
              <input className="input" inputMode="decimal" placeholder={dType === "percent" ? "Ex.: 10" : "Ex.: 15"} value={dText} onChange={(e) => setDText(e.target.value.replace(/[^\d.,]/g, ""))} />
            </div>
          </section>
        )}

        <section className="rounded-xl bg-gold-50 p-3 text-sm">
          <div className="flex justify-between"><span>Produtos</span><b>{brl(preview)}</b></div>
          {customTotal === undefined && discount > 0 && <div className="flex justify-between text-emerald-800"><span>Desconto</span><b>− {brl(discount)}</b></div>}
          <div className="flex justify-between"><span>Frete</span><b>{(order ? order.pickup : pickup) ? "entrega em mãos" : shipping === null ? "a combinar" : brl(shipping)}</b></div>
          <div className="mt-1 flex items-center justify-between gap-3 border-t border-gold-100 pt-1 text-base">
            <span>{order ? "Novo total" : "Total"}</span>
            {order ? <b>{brl(preview - discount + (shipping ?? 0))}{shipping === null ? " + frete" : ""}</b> : (
              <span className="flex items-center gap-1 font-bold">R$
                <input aria-label="Total do pedido" className="input w-28 py-1 text-right" inputMode="decimal" placeholder={(preview - discount + (shipping ?? 0)).toFixed(2).replace(".", ",")} value={totalText} onChange={(e) => setTotalText(e.target.value.replace(/[^\d.,]/g, ""))} />
              </span>
            )}
          </div>
          {!order && <p className="mt-1 text-xs text-ink/70">O total é calculado pelo catálogo, mas você pode digitar qualquer valor (já com o frete). Se digitar, o desconto é ignorado.</p>}
        </section>

        {!order && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold uppercase text-ink/60">Situação e data do pedido</h3>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="aguardando_pagamento">Aguardando pagamento</option>
              <option value="pago">Pago</option>
              <option value="entregue">Entregue (pedido antigo, já pago)</option>
            </select>
            <label className="block text-xs text-ink/70">Data do pedido (para pedidos antigos, coloque a data real)
              <input className="input mt-1" type="date" max={todaySP()} min="2024-01-01" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
            </label>
            {orderDate < todaySP() && <p className="text-xs text-ink/70">Pedido antigo: entra na data informada e conta no faturamento daquele mês. Se o valor era diferente do catálogo atual, digite o valor no campo "Total" do resumo.</p>}
          </section>
        )}
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <div className="flex gap-2"><button className="btn-gold flex-1" disabled={busy} onClick={save}>{busy ? "Salvando…" : order ? "Salvar alterações" : "Criar pedido"}</button><button className="rounded-full border border-gold-300 px-5 py-3" onClick={onClose}>Cancelar</button></div>
      </div>
    </div>
  );
}
