import { orderShortLines, brl, type Item } from "./orders";

export type NewOrderInfo = {
  number: number; customerName: string; city: string; uf: string;
  items: Pick<Item, "kind" | "ref_id" | "quantity" | "label">[];
  total: number; shippingPending: boolean; discount?: number;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** "Mariana Albuquerque de Souza" -> "Mariana S." (sem expor o nome completo no aviso). */
const shortName = (n: string) => { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : p[0]; };

export function newOrderText(o: NewOrderInfo, panelUrl = "https://painel.wondertea.com.br"): string {
  const items = orderShortLines(o.items as Item[]).join("\n");
  const total = `${brl(o.total)}${o.shippingPending ? " + frete a combinar" : " (com frete)"}`;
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

/** Avisa o grupo da equipe no Telegram. Nunca lança erro: se falhar, o pedido da cliente segue normalmente. */
export async function notifyNewOrder(o: NewOrderInfo): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chats = (process.env.TELEGRAM_CHAT_ID ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!token || chats.length === 0) return;
  const text = newOrderText(o);
  await Promise.all(chats.map(async (chat_id) => {
    try {
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id, text, parse_mode: "HTML", disable_web_page_preview: true }),
        signal: AbortSignal.timeout(5000),
      });
    } catch { /* aviso é opcional */ }
  }));
}
