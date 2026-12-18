"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { editCustomer } from "@/app/painel/actions";
import type { Order } from "@/lib/orders";

/** Corrige nome, WhatsApp e endereço de um pedido (qualquer situação). Não mexe nos itens nem nos outros pedidos da cliente. */
export default function EditCustomer({ order, onClose, onSaved }: { order: Order; onClose: () => void; onSaved: (msg?: string) => void }) {
  const [f, setF] = useState({ name: order.customer_name, phone: order.customer_phone, cep: order.cep, street: order.street, number: order.address_number, complement: order.complement ?? "", district: order.district, city: order.city, uf: order.uf });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [cepMsg, setCepMsg] = useState<string>();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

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

  async function save() {
    setBusy(true); setErr(undefined);
    const { data } = await browserClient().auth.getSession();
    const r = await editCustomer(data.session?.access_token ?? "", { orderId: order.id, ...f });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    onSaved(r.message ?? "Dados da cliente salvos.");
  }

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-black/40 p-3" role="dialog" aria-modal="true" aria-label={`Dados da cliente do pedido #${order.number}`}>
      <div className="mx-auto max-w-lg space-y-3 rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between"><h2 className="font-serif text-xl font-bold">Dados da cliente · pedido #{order.number}</h2><button className="text-sm underline" onClick={onClose}>Fechar</button></div>
        <p className="text-xs text-ink/70">A mudança vale só para este pedido.</p>
        <input className="input" placeholder="Nome" value={f.name} onChange={set("name")} />
        <input className="input" placeholder="WhatsApp" inputMode="tel" value={f.phone} onChange={set("phone")} />
        <div className="grid grid-cols-2 gap-2"><input className="input" placeholder="CEP" inputMode="numeric" autoComplete="postal-code" value={f.cep} onChange={(e) => { set("cep")(e); lookupCep(e.target.value); }} /><input className="input" placeholder="Número" value={f.number} onChange={set("number")} /></div>
        {cepMsg && <p className="text-sm text-ink/70">{cepMsg}</p>}
        <input className="input" placeholder="Rua" value={f.street} onChange={set("street")} />
        <input className="input" placeholder="Complemento" value={f.complement} onChange={set("complement")} />
        <input className="input" placeholder="Bairro" value={f.district} onChange={set("district")} />
        <div className="grid grid-cols-[1fr_5rem] gap-2"><input className="input" placeholder="Cidade" value={f.city} onChange={set("city")} /><input className="input" placeholder="UF" maxLength={2} value={f.uf} onChange={set("uf")} /></div>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <div className="flex gap-2"><button className="btn-gold flex-1" disabled={busy} onClick={save}>{busy ? "Salvando…" : "Salvar"}</button><button className="rounded-full border border-gold-300 px-4" onClick={onClose}>Cancelar</button></div>
      </div>
    </div>
  );
}
