import type { APIRoute } from 'astro';
import { ENV } from '../../lib/env';
import { db, hasDb, getUnit, listUnits, pricingOf, pricingRules, getSetting, todayISO, stayConfig } from '../../lib/data';
import { buildPaymentPlan, contractDates, isFree } from '../../lib/pricing';
import { sendMail, planHtml, wrap, esc } from '../../lib/mail';
import { fmtDate } from '../../lib/search';
import { t, type Lang } from '../../lib/i18n';

export const POST: APIRoute = async ({ request, redirect, url }) => {
  const f = await request.formData();
  const get = (k: string) => String(f.get(k) ?? '').trim();
  const back = get('return').startsWith('/') ? get('return') : '/';
  const lang: Lang = get('lang') === 'pt' ? 'pt' : 'en';
  const fail = (msg: string) => {
    const q = new URLSearchParams({ error: msg });
    for (const k of ['in', 'out', 'persons', 'stay']) if (get(k)) q.set(k, get(k));
    return redirect(`${back}?${q}#book`, 303);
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

  if (kind === 'booking') {
    const units = await listUnits();
    unit = units.find((u) => u.id === get('unit')) ?? null;
    if (!unit) return fail(t(lang, 'err_gone'));
    if (!checkIn || !checkOut || checkOut <= checkIn) return fail(t(lang, 'err_dates'));
    const c = contractDates(checkIn, checkOut, unit.cycle);
    if (!isFree(unit.blocks, c.start, c.end)) return fail(t(lang, 'err_taken'));
    const [rules, cfg] = await Promise.all([pricingRules(), stayConfig()]);
    plan = buildPaymentPlan({ pricing: pricingOf(unit), cycle: unit.cycle, checkIn, checkOut, today: todayISO(), persons, tiers: cfg.tiers, offers: cfg.offers, allowedOffers: unit.offers ?? undefined, discounts: rules.discounts, adminFeeRules: rules.adminFees, defaultAdminFee: unit.admin_fee ?? 150 });
    const names = [cfg.tiers.find((x) => x.slug === plan!.tier)?.name_pt ?? plan.tier, ...plan.offers.map((o) => cfg.offers.find((x) => x.slug === o)?.name_pt ?? o)];
    stay = names.join(' + ');
  }

  const row = {
    kind, unit_id: unit?.id ?? null, name, email,
    whatsapp: get('whatsapp') || null, check_in: checkIn || null, check_out: checkOut || null,
    stay_type: stay, persons: kind === 'booking' ? persons : null,
    profile: get('profile') || null, organisation: get('organisation') || null, heard_from: get('heard') || null,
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
  const adminLink = `${base}/admin/leads/${leadId}`;
  if (kind === 'booking' && unit && plan) {
    const subject = `[Novo pedido] ${unit.code ?? unit.id} · ${fmtDate(checkIn)} → ${fmtDate(checkOut)} · ${name}`;
    const details = `<p><strong>${esc(name)}</strong> · ${esc(email)}${row.whatsapp ? ' · ' + esc(row.whatsapp) : ''}</p>
<p>${esc(unit.title)} (${esc(unit.code ?? unit.id)}) · <a href="${base}/rooms/${unit.slug}">ver no site</a><br>Pessoas: ${persons} · Tipo: ${esc(stay ?? '—')} · Idioma: ${lang.toUpperCase()}${row.profile ? ' · Perfil: ' + esc(row.profile) : ''}${row.organisation ? ' · ' + esc(row.organisation) : ''}${row.heard_from ? ' · Conheceu por: ' + esc(row.heard_from) : ''}</p>
${row.message ? `<p>Mensagem: ${esc(row.message)}</p>` : ''}${planHtml(plan)}<p><a href="${adminLink}">Abrir no back office</a></p>`;
    await sendMail({ to: notify, subject, html: wrap(details), replyTo: email });
    const first = esc(name.split(' ')[0]);
    await sendMail({
      to: email,
      subject: lang === 'pt' ? `Recebemos o teu pedido – ${unit.title}` : `We've received your request – ${unit.title}`,
      html: wrap(lang === 'pt'
        ? `<p>Olá ${first},</p><p>Obrigado pelo teu pedido para <strong>${esc(unit.title)}</strong>. Fica aqui o resumo. Respondemos em 24 horas úteis.</p>${planHtml(plan, 'pt')}<p>Isto é um pedido, ainda não é uma reserva: não há nada a pagar agora. Se tiveres alguma dúvida, responde a este email ou escreve-nos no WhatsApp.</p><p>Até breve,<br>Equipa Porta 85</p>`
        : `<p>Hi ${first},</p><p>Thank you for your request for <strong>${esc(unit.title)}</strong>. Here is a summary. We'll get back to you within 24 working hours.</p>${planHtml(plan)}<p>This is a request, not a booking yet: nothing to pay now. If you have any question, just reply to this email or write to us on WhatsApp.</p><p>See you soon,<br>The Porta 85 team</p>`),
      replyTo: notify,
    });
  } else {
    await sendMail({ to: notify, subject: `[Contacto] ${name}`, html: wrap(`<p><strong>${esc(name)}</strong> · ${esc(email)}</p><p>${esc(row.message)}</p><p><a href="${adminLink}">Abrir no back office</a></p>`), replyTo: email });
  }
  return redirect(`${back}?sent=1${kind === 'booking' ? '#book' : ''}`, 303);
};
