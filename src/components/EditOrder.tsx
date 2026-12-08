"use client";
import { useMemo, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { editOrder } from "@/app/painel/actions";
import { COLLECTIONS, PRICES, TRIOS, trioShort } from "@/lib/catalog";
import { quoteCart, shippingFor } from "@/lib/pricing";
import { brl, orderToCart, type Order } from "@/lib/orders";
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

export default function EditOrder({ order, onClose, onSaved }: { order: Order; onClose: () => void; onSaved: () => void }) {
  const [cart, setCart] = useState<Cart>(() => orderToCart(order.order_items).cart);
  const [f, setF] = useState({ name: order.customer_name, phone: order.customer_phone, cep: order.cep, street: order.street, number: order.address_number, complement: order.complement ?? "", district: order.district, city: order.city, uf: order.uf, notes: order.notes ?? "" });
  const [addKind, setAddKind] = useState<Kind>("box3");
  const [addId, setAddId] = useState(COLLECTIONS[0].id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const bump = (k: Kind, id: string, d: 1 | -1) => setCart((c) => ({ ...c, [k]: { ...c[k], [id]: Math.max(0, (c[k][id] ?? 0) + d) } }));
  const options = addKind === "trios" ? TRIOS.map((t) => ({ id: t.id, label: cap(trioShort(t)) })) : COLLECTIONS.map((c) => ({ id: c.id, label: c.name }));
  const lines = (Object.keys(cart) as Kind[]).flatMap((k) => Object.entries(cart[k]).map(([id, q]) => ({ k, id, q })));
  const shipping = shippingFor(f.city, f.uf);
  const preview = useMemo(() => { const q = quoteCart(cart); return q.ok ? q.subtotal : 0; }, [cart]);

  async function save() {
    setBusy(true); setErr(undefined);
    const { data } = await browserClient().auth.getSession();
    const r = await editOrder(data.session?.access_token ?? "", { orderId: order.id, cart, name: f.name, phone: f.phone, cep: f.cep, street: f.street, number: f.number, complement: f.complement, district: f.district, city: f.city, uf: f.uf, notes: f.notes });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-black/40 p-3" role="dialog" aria-modal="true" aria-label={`Editar pedido #${order.number}`}>
      <div className="mx-auto max-w-lg space-y-4 rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between"><h2 className="font-serif text-xl font-bold">Editar pedido #{order.number}</h2><button className="text-sm underline" onClick={onClose}>Fechar</button></div>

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
              <button type="button" className="row-span-2 self-stretch rounded-full border border-gold-300 bg-white px-4 text-sm" onClick={() => bump(addKind, addId, 1)}>Adicionar</button>
              <select className="input !py-2" value={addId} onChange={(e) => setAddId(e.target.value)}>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold uppercase text-ink/60">Cliente e entrega</h3>
          <input className="input" placeholder="Nome" value={f.name} onChange={set("name")} />
          <input className="input" placeholder="WhatsApp" inputMode="tel" value={f.phone} onChange={set("phone")} />
          <div className="grid grid-cols-2 gap-2"><input className="input" placeholder="CEP" inputMode="numeric" value={f.cep} onChange={set("cep")} /><input className="input" placeholder="Número" value={f.number} onChange={set("number")} /></div>
          <input className="input" placeholder="Rua" value={f.street} onChange={set("street")} />
          <input className="input" placeholder="Complemento" value={f.complement} onChange={set("complement")} />
          <input className="input" placeholder="Bairro" value={f.district} onChange={set("district")} />
          <div className="grid grid-cols-[1fr_5rem] gap-2"><input className="input" placeholder="Cidade" value={f.city} onChange={set("city")} /><input className="input" placeholder="UF" maxLength={2} value={f.uf} onChange={set("uf")} /></div>
          <textarea className="input" rows={2} placeholder="Observações" value={f.notes} onChange={set("notes")} />
        </section>

        <section className="rounded-xl bg-gold-50 p-3 text-sm">
          <div className="flex justify-between"><span>Produtos</span><b>{brl(preview)}</b></div>
          <div className="flex justify-between"><span>Frete</span><b>{shipping === null ? "a combinar" : brl(shipping)}</b></div>
          <div className="mt-1 flex justify-between border-t border-gold-100 pt-1 text-base"><span>Novo total</span><b>{brl(preview + (shipping ?? 0))}{shipping === null ? " + frete" : ""}</b></div>
        </section>

        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <div className="flex gap-2"><button className="btn-gold flex-1" disabled={busy} onClick={save}>{busy ? "Salvando…" : "Salvar alterações"}</button><button className="rounded-full border border-gold-300 px-5 py-3" onClick={onClose}>Cancelar</button></div>
      </div>
    </div>
  );
}
