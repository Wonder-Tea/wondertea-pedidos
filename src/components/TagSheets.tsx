"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { orderShortLines, type Order } from "@/lib/orders";

/* Arte 440×1600 px = 55×200 mm. Áreas de escrita (em px da arte) abaixo de cada rótulo. */
const W = 440, H = 1600;
const AREAS = {
  nome: { top: 1156, h: 150 },
  endereco: { top: 1357, h: 175 },
  /** Pedido fica na metade de cima, de ponta-cabeça (a etiqueta é dobrada ao meio). Área acima do rótulo "Pedido:". */
  pedido: { left: 52, right: 400, top: 100, h: 595 },
};
const MM = 55 / W; // mm por pixel da arte
const pct = (n: number, base: number) => `${(n / base) * 100}%`;

/** Texto que reduz a fonte até caber na caixa. */
function Fit({ children, max, min = 7, bold }: { children: React.ReactNode; max: number; min?: number; bold?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    let size = max; el.style.fontSize = `${size}pt`;
    while (size > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) { size -= 0.25; el.style.fontSize = `${size}pt`; }
    setOverflow(el.scrollHeight > el.clientHeight + 1);
  });
  return (
    <div ref={box} className={`h-full w-full overflow-hidden leading-[1.25] ${bold ? "font-semibold" : ""} ${overflow ? "outline outline-2 outline-red-500" : ""}`} style={{ color: "#5a3f0c", fontFamily: "Georgia, 'Times New Roman', serif" }}>
      {children}
    </div>
  );
}

function Tag({ o }: { o: Order }) {
  const addr = `${o.street}, ${o.address_number}${o.complement ? ` — ${o.complement}` : ""} · ${o.district} · ${o.city}/${o.uf} · CEP ${o.cep}`;
  const box = (a: { top: number; h: number }) => ({ position: "absolute" as const, left: pct(40, W), width: pct(360, W), top: pct(a.top, H), height: pct(a.h, H) });
  return (
    <div className="tag relative bg-white" style={{ width: "55mm", height: "200mm" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/etiqueta/arte.png" alt="" className="absolute inset-0 h-full w-full" />
      <div style={box(AREAS.nome)}><Fit max={13} bold>{o.customer_name}</Fit></div>
      <div style={box(AREAS.endereco)}><Fit max={10}>{addr}</Fit></div>
      <div style={{ position: "absolute", left: pct(AREAS.pedido.left, W), width: pct(AREAS.pedido.right - AREAS.pedido.left, W), top: pct(AREAS.pedido.top, H), height: pct(AREAS.pedido.h, H), transform: "rotate(180deg)" }}>
        <Fit max={12}>
          {/* reserva o canto onde fica a folhinha da arte (embaixo à esquerda na folha; em cima à direita no texto girado) */}
          <div style={{ float: "right", width: `${120 * MM}mm`, height: `${160 * MM}mm` }} />
          {orderShortLines(o.order_items).map((l, i) => <div key={i}>{l}</div>)}
        </Fit>
      </div>
    </div>
  );
}

export function TagSheets({ orders }: { orders: Order[] }) {
  return (
    <div>
      <style>{`@page{size:A4;margin:0}@media print{html,body{background:#fff!important}.no-print{display:none!important}.page{margin:0!important;box-shadow:none!important}}.tag img{print-color-adjust:exact;-webkit-print-color-adjust:exact}.page{width:210mm;height:297mm;break-after:page;page-break-after:always;overflow:hidden;position:relative;background:#fff}.page:last-child{break-after:auto}`}</style>
      <button className="no-print btn-gold fixed right-4 top-4 z-10" onClick={() => window.print()}>Imprimir</button>
      <p className="no-print mx-auto max-w-md p-3 text-center text-xs">Imprima em A4 com escala 100% (sem “ajustar à página”). A etiqueta sai em 5,5 × 20 cm no centro da folha; recorte pelas bordas.</p>
      {orders.map((o) => (
        <div key={o.id} className="page mx-auto my-4 shadow print:my-0">
          <div style={{ position: "absolute", left: "77.5mm", top: "48.5mm" }}><Tag o={o} /></div>
        </div>
      ))}
    </div>
  );
}

