"use client";
import { trackEvent } from "@/app/actions";

export type FunnelEvent = "cover" | "start" | "step_1" | "cart" | "step_2" | "step_3";
const SID_KEY = "wt-sid";
const sent = new Set<string>();

/** Identificador anônimo da visita (sem dado pessoal). */
export function sessionId(): string {
  try {
    let id = sessionStorage.getItem(SID_KEY);
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(SID_KEY, id); }
    return id;
  } catch { return "anon-" + Math.random().toString(36).slice(2); }
}

/** Registra uma vez por visita e etapa. Falhas nunca atrapalham a cliente. */
export function track(event: FunnelEvent) {
  const sid = sessionId();
  const k = sid + event;
  if (sent.has(k)) return;
  sent.add(k);
  trackEvent(sid, event).catch(() => {});
}
