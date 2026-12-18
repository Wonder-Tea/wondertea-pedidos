import { orderShortLines, brl, type Item } from "./orders";

export type NewOrderInfo = {
  number: number; customerName: string; city: string; uf: string;
  items: Pick<Item, "kind" | "ref_id" | "quantity" | "label">[];
  total: number; shippingPending: boolean; discount?: number; pickup?: boolean;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** "Mariana Albuquerque de Souza" -> "Mariana S." (sem expor o nome completo no aviso). */
const shortName = (n: string) => { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : p[0]; };

export function newOrderText(o: NewOrderInfo, panelUrl = "https://painel.wondertea.com.br"): string {
  const items = orderShortLines(o.items as Item[]).join("\n");
  const total = `${brl(o.total)}${o.pickup ? " (entrega em mãos, sem frete)" : o.shippingPending ? " + frete a combinar" : " (com frete)"}`;
  return [
    `🛍️ <b>Novo pedido #${o.number}</b>`,
    `${esc(shortName(o.customerName))} · ${esc(o.city)}/${esc(o.uf.toUpperCase())}`,
    "",
    esc(items),
    "",
    `Total: <b>${esc(total)}</b>`,
    `<a href="${panelUrl}">Abrir o painel</a>`,
  ].join("\n");
}

export type SendResult = { ok: true } | { ok: false; error: string };

/** Envia um texto (HTML) a todos os chats configurados. Devolve o motivo em português se algo falhar (nunca inclui o token). */
export async function sendTelegram(text: string): Promise<SendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chats = (process.env.TELEGRAM_CHAT_ID ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!token) return { ok: false, error: "TELEGRAM_BOT_TOKEN não está configurado neste deploy da Vercel (cadastre e faça Redeploy)." };
  if (chats.length === 0) return { ok: false, error: "TELEGRAM_CHAT_ID não está configurado neste deploy da Vercel (cadastre e faça Redeploy)." };
  const errors: string[] = [];
  await Promise.all(chats.map(async (chat_id) => {
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id, text, parse_mode: "HTML", disable_web_page_preview: true }),
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) { const j = (await r.json().catch(() => ({}))) as { description?: string }; errors.push(`${r.status} ${j.description ?? ""}`.trim()); }
    } catch (e) { errors.push(e instanceof Error ? e.message : "falha de rede"); }
  }));
  return errors.length ? { ok: false, error: errors.join(" | ") } : { ok: true };
}

/** Avisa o grupo da equipe sobre um pedido novo. Nunca lança erro: se falhar, o pedido da cliente segue normalmente (e o motivo vai para o log). */
export async function notifyNewOrder(o: NewOrderInfo): Promise<void> {
  const r = await sendTelegram(newOrderText(o));
  if (!r.ok) console.error("[telegram] aviso de novo pedido falhou:", r.error);
}
