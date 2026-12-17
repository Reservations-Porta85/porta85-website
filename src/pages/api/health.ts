import type { APIRoute } from 'astro';
import { hasDb, db } from '../../lib/data';
import { ENV } from '../../lib/env';
// Diagnostics without secrets: which services are configured and reachable.
export const GET: APIRoute = async () => {
  // public endpoint: only yes/no answers, no URLs, counts or error messages
  const out: Record<string, unknown> = { db_configured: hasDb(), mail_configured: Boolean(ENV.RESEND_API_KEY && ENV.MAIL_FROM) };
  if (hasDb()) {
    const { error } = await db().from('units').select('id', { count: 'exact', head: true });
    out.db_ok = !error;
    const { data } = await db().from('sync_log').select('finished_at,ok').order('id', { ascending: false }).limit(1).maybeSingle();
    out.last_sync_ok = data?.ok ?? null;
    out.last_sync_at = data?.finished_at ?? null;
  }
  return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
};
