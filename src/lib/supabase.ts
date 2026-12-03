import { createClient } from "@supabase/supabase-js";

/** Cliente com service role: usar SOMENTE no servidor (server actions / route handlers). */
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase não configurado (veja .env.example)");
  return createClient(url, key, { auth: { persistSession: false } });
}
