import type { APIRoute } from 'astro';
import { ENV } from '../../lib/env';
import { db, hasDb, getUnit, listUnits, pricingOf, pricingRules, getSetting, todayISO, stayConfig } from '../../lib/data';
import { buildPaymentPlan, contractDates, isFree } from '../../lib/pricing';
import { sendMail } from '../../lib/mail';
import { bookingInternal, bookingCustomer, contactInternal, contactCustomer, type EmailCtx } from '../../lib/emails';
import { fmtDate } from '../../lib/search';
import { t, ptTitle, type Lang } from '../../lib/i18n';
import { aptDetailsAll, quote, CLEANING_FREQS, type CleaningFreq } from '../../lib/apartments';

export const POST: APIRoute = async ({ request, redirect, url }) => {
  const f = await request.formData();
  const get = (k: string) => String(f.get(k) ?? '').trim();
  // only paths of this site ("//other.site" would send people elsewhere)
  const back = /^\/(?![\/\\])/.test(get('return')) ? get('return') : '/';
  const lang: Lang = get('lang') === 'pt' ? 'pt' : 'en';
  const fail = (msg: string) => {
    const q = new URLSearchParams({ error: msg });
    for (const k of ['in', 'out', 'persons', 'stay', 'cleaning']) if (get(k)) q.set(k, get(k));
    return redirect(`${back}?${q}${get('segment') === 'apartments' && get('kind') === 'contact' ? '#contact' : '#book'}`, 303);
  };

  if (get('website')) return redirect(`${back}?sent=1`, 303); // honeypot: pretend success
  const kind = get('kind') === 'contact' ? 'contact' : 'booking';
  const name = get('name').slice(0, 120);
  const email = get('email').slice(0, 200);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(t(lang, 'err_name_email'));
  if (get('consent') !== '1') return fail(t(lang, 'err_consent'));

  const base = ENV.SITE_URL || url.origin;
  let unit = null as Awaited<ReturnType<typeof getUnit>>;
  let plan = null as ReturnType<typeof buildPaymentPlan> | null;
  const checkIn = get('in'), checkOut = get('out');
  const persons = Math.max(1, Number(get('persons') || 1));
  let stay: string | null = null;

  const segment = get('segment') === 'apartments' ? 'apartments' : 'rooms';
  const profileNames: Record<string, string> = { private: 'Particular', company: 'Empresa', partner: 'Parceiro' };
  const notes: string[] = [];
  if (segment === 'apartments' && get('pet') === '1') notes.push(`Com animal de estimação${get('pet_info') ? ` (${get('pet_info').slice(0, 200)})` : ''}`);

  if (kind === 'booking' && segment === 'apartments') {
    const units = await listUnits();
    unit = units.find((u) => u.id === get('unit')) ?? null;
    if (!unit) return fail(t(lang, 'err_gone'));
    if (!checkIn || !checkOut || checkOut <= checkIn) return fail(t(lang, 'err_dates'));
    const c = contractDates(checkIn, checkOut, unit.cycle);
    if (!isFree(unit.blocks, c.start, c.end)) return fail(t(lang, 'err_taken'));
    const freq = (CLEANING_FREQS as string[]).includes(get('cleaning')) ? (get('cleaning') as CleaningFreq) : 'none';
    const det = (await aptDetailsAll())[unit.id];
    const qt = await quote(unit, det, checkIn, checkOut, freq);
    plan = qt.plan;
    const fr: Record<CleaningFreq, string> = { none: 'sem limpeza', monthly: 'mensal', fortnightly: 'quinzenal', weekly: 'semanal' };
    stay = `Apartamentos · Limpeza: ${fr[freq]}${qt.cleaning.services ? ` (${qt.cleaning.services} × ${qt.cleaning.price} € = ${qt.cleaning.total} €)` : ''} · Total da estadia ${qt.stayTotal} €`;
  } else if (kind === 'booking') {
    const units = await listUnits();
    unit = units.find((u) => u.id === get('unit')) ?? null;
    if (!unit) return fail(t(lang, 'err_gone'));
    if (!checkIn || !checkOut || checkOut <= checkIn) return fail(t(lang, 'err_dates'));
    const c = contractDates(checkIn, checkOut, unit.cycle);
    if (!isFree(unit.blocks, c.start, c.end)) return fail(t(lang, 'err_taken'));
    const [rules, cfg] = await Promise.all([pricingRules(), stayConfig()]);
    plan = buildPaymentPlan({ pricing: pricingOf(unit), cycle: unit.cycle, checkIn, checkOut, today: todayISO(), persons, student: get('student') === '1', tiers: cfg.tiers, offers: cfg.offers, allowedOffers: unit.offers ?? undefined, discounts: rules.discounts, adminFeeRules: rules.adminFees, defaultAdminFee: unit.admin_fee ?? 150 });
    const names = [cfg.tiers.find((x) => x.slug === plan!.tier)?.name_pt ?? plan.tier, ...plan.offers.map((o) => cfg.offers.find((x) => x.slug === o)?.name_pt ?? o)];
    stay = names.join(' + ') + (plan.studentDiscount ? ' · ESTUDANTE: desconto pedido, confirmar matrícula' : '');
  }

  const row = {
    kind, unit_id: unit?.id ?? null, name, email,
    whatsapp: get('whatsapp') || null, check_in: checkIn || null, check_out: checkOut || null,
    stay_type: segment === 'apartments' ? [stay ?? 'Apartamentos', ...notes].join(' · ') : stay, persons: kind === 'booking' ? persons : null,
    profile: segment === 'apartments' ? (profileNames[get('profile')] ?? null) : get('profile') || (get('student') === '1' ? 'student' : null), organisation: get('organisation') || null, heard_from: get('heard') || null,
    message: get('message').slice(0, 4000) || null, consent: true, plan,
    utm: Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign'].map((k) => [k, new URL(request.headers.get('referer') || base).searchParams.get(k)]).filter(([, v]) => v)),
  };

  let leadId = 'demo';
  if (hasDb()) {
    const { data, error } = await db().from('leads').insert(row).select('id').single();
    if (error) { console.error(error); return fail(t(lang, 'err_generic')); }
    leadId = data.id;
    await db().from('lead_events').insert({ lead_id: leadId, actor: 'website', event: 'created' });
  } else {
    console.log('[lead:demo]', row);
  }

  const notify = await getSetting('notify_email', 'reservations@porta85.com');
  const ctx: EmailCtx = { base, lang, name, email, phone: row.whatsapp, message: row.message, profile: row.profile, organisation: row.organisation, heard: row.heard_from, adminLink: `${base}/admin/leads/${leadId}` };
  if (kind === 'booking' && unit && plan) {
    const b = { ...ctx, unit, plan, checkIn, checkOut, persons, stay: row.stay_type };
    const a = bookingInternal(b), c = bookingCustomer(b);
    await sendMail({ to: notify, replyTo: email, ...a });
    await sendMail({ to: email, replyTo: notify, ...c });
  } else {
    const a = contactInternal(ctx), c = contactCustomer(ctx);
    await sendMail({ to: notify, replyTo: email, ...a });
    await sendMail({ to: email, replyTo: notify, ...c });
  }
  return redirect(`${back}?sent=1${kind === 'booking' ? '#book' : segment === 'apartments' ? '#contact' : ''}`, 303);
};
