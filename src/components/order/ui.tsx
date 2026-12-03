"use client";
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function QtyControl({ value, onMinus, onPlus }: { value: number; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" aria-label="Diminuir" className="h-10 w-10 rounded-full border-[1.5px] border-gold-300 text-xl text-gold-700 active:bg-gold-50" onClick={onMinus}>−</button>
      <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label="Aumentar" className="h-10 w-10 rounded-full border-[1.5px] border-gold-300 text-xl text-gold-700 active:bg-gold-50" onClick={onPlus}>+</button>
    </div>
  );
}

/** Miniatura redonda do sabor. */
export function Thumb({ src, size = 32 }: { src: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
}
