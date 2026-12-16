import type { APIRoute } from 'astro';
import { hasDb, db } from '../../lib/data';
import { ENV } from '../../lib/env';
// Diagnostics without secrets: which services are configured and reachable.
export const GET: APIRoute = async () => {
  const out: Record<string, unknown> = { db_configured: hasDb(), mail_configured: Boolean(ENV.RESEND_API_KEY && ENV.MAIL_FROM), site_url: ENV.SITE_URL ?? null, has_supabase_url: Boolean(ENV.SUPABASE_URL), has_supabase_key: Boolean(ENV.SUPABASE_SERVICE_ROLE_KEY), supabase_url_looks_ok: /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(ENV.SUPABASE_URL ?? '') };
  if (hasDb()) {
    const { count, error } = await db().from('units').select('id', { count: 'exact', head: true });
    out.db_ok = !error; out.units = count ?? 0; if (error) out.db_error = error.message;
    const { data } = await db().from('sync_log').select('finished_at,ok').order('id', { ascending: false }).limit(1).maybeSingle();
    out.last_sync = data ?? null;
  }
  return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
};
