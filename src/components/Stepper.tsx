const LABELS = ["Chás", "Revisão", "Entrega"];

export default function Stepper({ step, onGo }: { step: number; onGo: (n: number) => void }) {
  return (
    <ol className="grid grid-cols-3" aria-label="Etapas do pedido">
      {LABELS.map((label, i) => {
        const n = i + 1, done = n < step, now = n === step;
        return (
          <li key={label} className="relative flex justify-center">
            {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[15px] h-[3px] w-full rounded transition-colors ${n <= step ? "bg-gold-600" : "bg-gold-100"}`} />}
            <button type="button" disabled={!done} onClick={() => onGo(n)} aria-current={now ? "step" : undefined}
              className="relative z-10 grid justify-items-center gap-1.5 disabled:cursor-default">
              <span className={`grid h-8 w-8 place-items-center rounded-full border-2 text-sm font-semibold transition ${done ? "border-gold-600 bg-gold-600 text-white" : now ? "border-gold-600 bg-white text-gold-700 ring-4 ring-gold-100" : "border-gold-100 bg-white text-ink/50"}`}>{done ? "✓" : n}</span>
              <span className={`text-[13px] ${now ? "font-semibold text-ink" : "text-ink/60"}`}>{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
