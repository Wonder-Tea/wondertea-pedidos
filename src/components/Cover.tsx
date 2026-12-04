"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/funnel";

const SEEN_KEY = "wt-cover-v1";
type Phase = "idle" | "playing" | "leaving" | "gone";

/** Capa em tela cheia: ao tocar em "Começar meu pedido" toca o vídeo (a pedrinha cai na xícara, a câmera sobe e mergulha no chá)
 *  e a capa se dissolve no formulário. Aparece uma vez por visita; sem vídeo/movimento, apenas se dissolve. */
export default function Cover() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [videoOk, setVideoOk] = useState(true);
  const [moving, setMoving] = useState(false);
  const [shown, setShown] = useState(false); // o vídeo já está de fato tocando
  const [mist, setMist] = useState(false); // névoa dourada e rosa nos instantes finais
  const vid = useRef<HTMLVideoElement>(null);
  const done = useRef(false);

  // O script do layout já marcou <html data-cover="off"> se a capa não deve aparecer.
  useEffect(() => {
    if (document.documentElement.dataset.cover === "off") { setPhase("gone"); return; }
    setMoving(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    track("cover");
  }, []);

  useEffect(() => {
    document.body.style.overflow = phase === "gone" ? "" : "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [phase]);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    try { sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* ignora */ }
    document.documentElement.dataset.cover = "off";
    window.dispatchEvent(new Event("wt-cover-done"));
    setPhase("leaving");
    window.scrollTo({ top: 0 });
    setTimeout(() => setPhase("gone"), 1700);
  }, []);

  const begin = () => {
    track("start");
    const v = vid.current;
    if (!moving || !videoOk || !v) { finish(); return; }
    setPhase("playing");
    v.muted = false; // o toque no botão libera o som (gota d'água e brilho mágico)
    v.volume = 0.9;
    v.play().catch(() => { v.muted = true; v.play().catch(() => finish()); }); // sem permissão de som: toca mudo
    setTimeout(() => { if (!v.currentTime) finish(); }, 4500); // conexão muito lenta: segue sem o vídeo
  };

  if (phase === "gone") return null;
  const playing = phase === "playing";
  return (
    <div
      aria-label="Boas-vindas Wonder Tea"
      className={`fixed inset-0 z-50 overflow-hidden bg-[#f9f9f9] transition-opacity duration-[1600ms] ease-in-out ${phase === "leaving" ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <div className="relative mx-auto h-full w-full max-w-[560px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/capa/capa.jpg" alt="Wonder Tea — chás artesanais" className={`absolute inset-0 h-full w-full object-cover ${shown ? "opacity-0" : ""}`} />
        {moving && videoOk && (
          <video
            ref={vid}
            muted playsInline preload="auto"
            onPlaying={() => setShown(true)}
            onTimeUpdate={(e) => { const v = e.currentTarget; if (!v.duration) return; if (v.currentTime > v.duration - 1.5) setMist(true); if (v.currentTime > v.duration - 0.25) finish(); }}
            onEnded={finish}
            className={`cover-video absolute inset-0 h-full w-full object-cover ${shown ? "is-playing" : "opacity-0"}`}
          >
            <source src="/capa/entrada.webm" type="video/webm" />
            <source src="/capa/entrada.mp4" type="video/mp4" onError={() => setVideoOk(false)} />
          </video>
        )}
        {/* Véu dourado e rosa: some assim que o vídeo começa */}
        <div aria-hidden className={`pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-[52%] via-[#f6c9b8]/55 via-[76%] to-[#f3d9a0]/90 transition-opacity duration-500 ${playing ? "opacity-0" : ""}`} />
        {/* Névoa com as cores do fundo do formulário: o redemoinho clareia até virar o creme dourado e rosa */}
        <div aria-hidden className={`cover-mist pointer-events-none absolute inset-0 transition-opacity duration-[1400ms] ease-in-out ${mist ? "opacity-100" : "opacity-0"}`} />
        <div className={`absolute inset-x-6 bottom-[max(3.5rem,env(safe-area-inset-bottom))] transition-opacity duration-500 ${playing ? "pointer-events-none opacity-0" : "cover-in"}`}>
          <button type="button" onClick={begin} className="cover-btn relative w-full overflow-hidden rounded-full bg-gradient-to-b from-gold-500 to-gold-700 py-[19px] text-[19px] font-bold text-white shadow-[0_10px_26px_rgba(140,95,25,.45),inset_0_1px_0_rgba(255,255,255,.4)] active:scale-[.98]">
            Começar meu pedido
          </button>
        </div>
        {playing && (
          <button type="button" onClick={finish} className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] rounded-full bg-white/60 px-3.5 py-1.5 text-sm font-semibold text-gold-700 backdrop-blur">
            Pular
          </button>
        )}
      </div>
    </div>
  );
}
