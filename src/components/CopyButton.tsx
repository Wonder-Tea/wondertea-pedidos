"use client";
import { useState } from "react";

export default function CopyButton({ text, label = "Copiar código PIX" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn-gold w-full" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2500); } catch { /* ignora */ }
    }}>{done ? "Copiado! ✓" : label}</button>
  );
}
