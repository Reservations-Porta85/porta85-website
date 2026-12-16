// Porta 85 — Vivin → Supabase sync (read-only on Vivin).
// Runs on a schedule (GitHub Actions). Env: VIVIN_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// optional RESEND_API_KEY + MAIL_FROM for the failure alert.
// Only Vivin-owned columns are written (vivin_* for content). Manual overrides (title_en, photos, kind, published…) are never touched.

import { createClient } from '@supabase/supabase-js';

const BASE = 'https://api.vivin.app/partner-api';
const { VIVIN_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, MAIL_FROM } = process.env;
if (!VIVIN_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing env: VIVIN_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function vivin(path, attempt = 1) {
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${VIVIN_API_KEY}`, Accept: 'application/json' } });
  if (res.status === 429 && attempt <= 3) {
    const wait = Number(res.headers.get('Retry-After') || 10) * 1000;
    await new Promise((r) => setTimeout(r, wait));
    return vivin(path, attempt + 1);
  }
  if (!res.ok) throw new Error(`Vivin ${path} → HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}
const asArray = (x) => (Array.isArray(x) ? x : x?.data ?? x?.items ?? x?.listings ?? x?.properties ?? []);
const num = (x) => (x === null || x === undefined || x === '' || isNaN(Number(x)) ? null : Number(x));

function rentByMonthFrom(room, listing) {
  const out = {};
  const pr = room?.pricing;
  if (pr?.rentByMonth && typeof pr.rentByMonth === 'object') {
    for (const [k, v] of Object.entries(pr.rentByMonth)) if (num(v)) out[Number(k)] = num(v);
  }
  if (!Object.keys(out).length && Array.isArray(listing?.rentsPerMonth)) {
    for (const r of listing.rentsPerMonth) if (num(r.rent)) out[Number(r.month)] = num(r.rent);
  }
  return Object.keys(out).length ? out : null;
}

function imagesFrom(x) {
  return asArray(x?.images).map((im) => (typeof im === 'string' ? im : im?.url ?? im?.src)).filter(Boolean);
}

async function sendAlert(text) {
  if (!RESEND_API_KEY || !MAIL_FROM) return;
  const { data } = await db.from('settings').select('value').eq('key', 'notify_email').maybeSingle();
  const to = data?.value || 'reservations@porta85.com';
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: MAIL_FROM, to, subject: '[Alerta Vivin] Sincronização falhou', text }),
  }).catch(() => {});
}

async function main() {
  const { data: logRow } = await db.from('sync_log').insert({}).select('id').single();
  try {
    const [propsRaw, listingsRaw] = await Promise.all([vivin('/properties'), vivin('/listings')]);
    const properties = asArray(propsRaw);
    const listings = new Map(asArray(listingsRaw).map((l) => [String(l.externalId), l]));
    const now = new Date().toISOString();

    const propRows = [];
    const unitRows = [];
    for (const p of properties) {
      const pid = String(p.id);
      const rooms = asArray(p.rooms);
      // Vivin code of the property (e.g. ABR15_1): its name when it looks like a code, else the prefix of its listings' internal names
      const codeLike = (x) => typeof x === 'string' && /^[A-Z0-9]+(_[A-Z0-9]+)*$/i.test(x) && !/\s/.test(x);
      const firstInternal = rooms.map((r) => listings.get(String(r.id))?.listingInternalName).find(Boolean);
      const pcode = codeLike(p.name) ? p.name : firstInternal ? String(firstInternal).split('_').slice(0, -1).join('_') : null;
      propRows.push({
        id: pid,
        code: pcode,
        name: p.name ?? pid,
        address: p.address?.formatted ?? null,
        rooms_count: rooms.filter((r) => r.type !== 'entire_property').length || null,
        vivin_description: p.description ?? null,
        vivin_photos: imagesFrom(p),
        vivin_raw: p,
        synced_at: now,
      });
      for (const r of rooms) {
        // whole-property units (studios, apartments) use the property id; rooms use <propertyId>_<roomId>
        const candidates = [String(r.id), `${pid}_${r.id}`, pid];
        const ext = candidates.find((c) => listings.has(c)) ?? String(r.id);
        const l = listings.get(ext) ?? {};
        const title = r.name ?? null;
        const isStudio = /studio|est[uú]dio/i.test(title ?? '');
        const pr = r.pricing ?? {};
        const rbm = rentByMonthFrom(r, l);
        const fixed = pr.rentType ? pr.rentType !== 'variable' : l.isRentFixed !== false;
        unitRows.push({
          id: ext,
          code: l.listingInternalName ?? null,
          property_id: pid,
          vivin_kind: r.type === 'entire_property' ? 'apartment' : isStudio ? 'studio' : 'room',
          vivin_title: title,
          size_m2: num(r.area),
          vivin_photos: imagesFrom(r),
          ...(typeof r.couplesAllowed === 'boolean' ? { couples_allowed: r.couplesAllowed } : {}),
          ...(r.paymentPlan?.cadence && ['fortnightly', 'monthly', 'daily'].includes(r.paymentPlan.cadence) ? { cycle: r.paymentPlan.cadence } : {}),
          capacity: num(r.maxOccupants) ?? num(l.capacity) ?? 1,
          ...(typeof r.ensuite === 'boolean' ? { private_bathroom: r.ensuite } : {}),
          rent_type: fixed || !rbm ? 'fixed' : 'variable',
          base_rent: num(pr.monthlyRent) ?? (rbm ? Math.max(...Object.values(rbm)) : num(l.rent)),
          rent_by_month: rbm,
          extra_per_tenant: num(l.extraPricePerTenant),
          deposit: num(pr.deposit) ?? (l.depositMode === 'fixed' ? num(l.depositValue) : null),
          admin_fee: num(pr.fees?.admin) ?? num(l.adminFeeValue),
          cleaning_fee: num(l.cleaningFeeValue),
          bills_cap: num(l.billsIncludedMaxValue),
          min_stay_months: Math.max(1, num(r.leaseTerms?.minStay) ?? num(l.minStayPeriod) ?? 1),
          max_stay_months: num(l.maxStayPeriod),
          available_from: r.availableFrom ?? l.availableFrom ?? null,
          status: r.status ?? null,
          blocks: asArray(l.unavailabilities).map((u) => ({ from: u.from, to: u.to, reason: u.reason ?? null })),
          vivin_raw: { room: r, listing: l },
          synced_at: now,
        });
      }
    }

    for (let i = 0; i < propRows.length; i += 200) {
      const { error } = await db.from('properties').upsert(propRows.slice(i, i + 200), { onConflict: 'id' });
      if (error) throw error;
    }
    for (let i = 0; i < unitRows.length; i += 200) {
      const { error } = await db.from('units').upsert(unitRows.slice(i, i + 200), { onConflict: 'id' });
      if (error) throw error;
    }
    await db.from('sync_log').update({ finished_at: new Date().toISOString(), ok: true, units: unitRows.length, properties: propRows.length }).eq('id', logRow.id);
    console.log(`OK: ${propRows.length} properties, ${unitRows.length} units`);
  } catch (e) {
    const msg = String(e?.message ?? e);
    await db.from('sync_log').update({ finished_at: new Date().toISOString(), ok: false, error: msg }).eq('id', logRow.id);
    const { data: last } = await db.from('sync_log').select('ok').order('id', { ascending: false }).limit(2);
    if (last && last.length === 2 && last.every((r) => r.ok === false)) await sendAlert(`A sincronização com o Vivin falhou duas vezes seguidas.\n\nErro: ${msg}`);
    console.error(msg);
    process.exit(1);
  }
}

main();
