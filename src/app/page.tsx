import OrderForm from "@/components/OrderForm";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 pb-40 pt-8">
      <header className="mb-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Wonder Tea — chás artesanais" className="mx-auto w-56 mix-blend-multiply" />
        <p className="mt-3 font-serif text-xl text-gold-700">Pedrinhas de chá cristalizadas, feitas à mão.</p>
        <p className="mt-1 text-sm text-ink/70">Monte seu pedido abaixo. Você paga por PIX ao final.</p>
      </header>
      <OrderForm />
    </main>
  );
}
