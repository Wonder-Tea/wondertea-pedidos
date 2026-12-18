import { notFound } from "next/navigation";
import ClearCart from "@/components/ClearCart";
import RememberOrder from "@/components/RememberOrder";
import RebuildOrder from "@/components/RebuildOrder";
import { orderToCart, type Item } from "@/lib/orders";
import CopyButton from "@/components/CopyButton";
import { adminClient } from "@/lib/supabase";
import { buildPix, PIX_ACCOUNT } from "@/lib/pix";

export const dynamic = "force-dynamic";
const brl = (n: number) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 2 });

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = adminClient();
  const { data: order } = await db.from("orders").select("*, order_items(*)").eq("id", id).single();
  if (!order) notFound();

  const pickup = order.pickup === true;
  const pending = order.shipping_pending as boolean;
  const pix = pending ? null : buildPix({ ...PIX_ACCOUNT, amount: Number(order.total), txid: `WT${order.number}` });
  const { cart, unknown } = orderToCart(order.order_items as Item[]);
  const form = { name: order.customer_name, phone: order.customer_phone, cep: order.cep, street: order.street, number: order.address_number, complement: order.complement ?? "", district: order.district, city: order.city, uf: order.uf, notes: order.notes ?? "" };
  const wa = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  const msg = pending
    ? `Olá! Fiz o pedido #${order.number} no site da Wonder Tea e preciso do valor do frete para ${order.city}/${order.uf}.`
    : `Olá! Acabei de fazer o pedido #${order.number} (${brl(order.total)}) e estou enviando o comprovante do PIX.`;

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <ClearCart />
      <RememberOrder id={order.id} number={order.number} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Wonder Tea" className="mx-auto w-40 mix-blend-multiply" />
      <h1 className="mt-4 text-center font-serif text-3xl font-semibold">Pedido #{order.number} recebido 💛</h1>
      <p className="mt-1 text-center text-sm">Obrigada, {String(order.customer_name).split(" ")[0]}!</p>

      <section className="card mt-6 p-4">
        <ul className="divide-y divide-gold-100 text-sm">
          {order.order_items.map((i: { id: string; quantity: number; label: string; total: number }) => (
            <li key={i.id} className="flex justify-between gap-3 py-2"><span>{i.quantity}× {i.label}</span><span>{brl(i.total)}</span></li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Entrega</dt><dd>{pickup ? "Entrega em mãos (sem frete)" : pending ? "a combinar" : brl(order.shipping)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{brl(order.total)}{pending && " + frete"}</dd></div>
        </dl>
      </section>

      {pix ? (
        <section className="card mt-4 space-y-3 p-4">
          <h2 className="font-serif text-xl font-semibold">Pague com PIX</h2>
          <p className="text-sm">Copie o código, abra o app do seu banco e escolha <b>PIX Copia e Cola</b>. Favorecido: {PIX_ACCOUNT.name} · {PIX_ACCOUNT.bank}.</p>
          <textarea readOnly className="input h-24 text-xs" value={pix} />
          <CopyButton text={pix} />
          <p className="text-xs text-ink/70">Chave PIX (e-mail): {PIX_ACCOUNT.key}</p>
        </section>
      ) : (
        <section className="card mt-4 p-4 text-sm">Como o endereço fica fora de São Paulo capital, vamos calcular o frete pela sua região e te chamar no WhatsApp com o valor final e o PIX.</section>
      )}

      {unknown.length === 0 && order.status !== "cancelado" && <RebuildOrder cart={cart} form={form} />}

      {wa && (
        <a className="btn-gold mt-4 block text-center" href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`}>
          {pending ? "Falar sobre o frete no WhatsApp" : "Enviar comprovante no WhatsApp"}
        </a>
      )}
    </main>
  );
}
