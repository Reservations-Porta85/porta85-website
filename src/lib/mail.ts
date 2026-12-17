// Porta 85 — transactional email (Resend). Without RESEND_API_KEY + MAIL_FROM, emails are only logged (dry run).
import { ENV } from './env';
import { eur, fmtDate } from './search';
import { monthLabel } from './i18n';
import type { PaymentPlan } from './pricing';

export type MailResult = { ok: boolean; dryRun?: boolean; error?: string };

export async function sendMail(opts: { to: string; subject: string; html: string; replyTo?: string }): Promise<MailResult> {
  if (!ENV.RESEND_API_KEY || !ENV.MAIL_FROM) {
    console.log('[mail:dry-run]', opts.to, opts.subject);
    return { ok: true, dryRun: true };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${ENV.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: ENV.MAIL_FROM, to: opts.to, subject: opts.subject, html: opts.html, reply_to: opts.replyTo }),
    });
    if (!res.ok) {
      const error = `${res.status} ${await res.text()}`;
      console.error('[mail] failed', error);
      return { ok: false, error };
    }
    return { ok: true };
  } catch (e) {
    console.error('[mail] failed', e);
    return { ok: false, error: String(e) };
  }
}

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// Brand colours (email clients need inline styles)
const C = { floresta: '#123A2B', verde: '#48D597', menta: '#E9F8EF', fundo: '#F7FAF8', cinza: '#55665E', linhas: '#DCE5E0' };
const FONT = "'Plus Jakarta Sans', Arial, Helvetica, sans-serif";

/** Button that works in all mail clients. `kind` primary = Floresta, green = Verde Porta (text always Floresta on green). */
export function button(href: string, label: string, kind: 'primary' | 'green' | 'light' = 'primary') {
  const bg = kind === 'primary' ? C.floresta : kind === 'green' ? C.verde : C.menta;
  const fg = kind === 'primary' ? '#ffffff' : C.floresta;
  return `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};font-family:${FONT};font-weight:700;font-size:15px;line-height:1;text-decoration:none;padding:14px 22px;border-radius:12px;margin:4px 8px 4px 0">${esc(label)}</a>`;
}

/** Full branded email. `base` = site origin (for the logo and links). */
export function layout(o: { base: string; lang?: 'en' | 'pt'; preheader?: string; body: string; internal?: boolean }) {
  const pt = o.lang === 'pt';
  const foot = o.internal
    ? 'Email automático do site Porta 85.'
    : pt
      ? 'Porta 85 · Quartos e estúdios em Lisboa · WhatsApp +351 912 736 930'
      : 'Porta 85 · Rooms and studios in Lisbon · WhatsApp +351 912 736 930';
  return `<!doctype html><html lang="${pt ? 'pt' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Porta 85</title></head>
<body style="margin:0;padding:0;background:${C.fundo}">
<span style="display:none!important;opacity:0;max-height:0;overflow:hidden">${esc(o.preheader ?? '')}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.fundo}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;border:1px solid ${C.linhas}">
<tr><td style="padding:24px 28px 8px"><a href="${esc(o.base)}${pt ? '/pt' : ''}"><img src="${esc(o.base)}/brand/logo-email.png" width="54" height="40" alt="Porta 85" style="display:block;border:0"></a></td></tr>
<tr><td style="padding:8px 28px 28px;font-family:${FONT};font-size:15px;line-height:1.55;color:${C.floresta}">${o.body}</td></tr>
</table>
<p style="font-family:${FONT};font-size:12px;color:${C.cinza};margin:16px 0 0">${esc(foot)}<br><a href="${esc(o.base)}${pt ? '/pt' : ''}" style="color:${C.cinza}">porta85.com</a></p>
</td></tr></table></body></html>`;
}

/** Payment plan as a table, in the customer's language. */
export function planHtml(plan: PaymentPlan, lang: 'en' | 'pt' = 'en') {
  const pt = lang === 'pt';
  const loc = pt ? 'pt-PT' : 'en-GB';
  const money = (n: number) => eur(n, lang);
  const L = pt
    ? { c: 'Contrato', tr: 'Total de renda', avg: 'Média por mês', d: 'Caução (devolvida no fim)', a: 'Taxa administrativa (única)', due: 'A caução e a taxa administrativa pagam-se até ao dia anterior ao check-in. As rendas pagam-se mês a mês.' }
    : { c: 'Contract', tr: 'Total rent', avg: 'Average per month', d: 'Deposit (refunded at the end)', a: 'Admin fee (one-off)', due: 'Deposit and admin fee are due by the day before check-in. Rent is paid month by month.' };
  const td = `style="padding:8px 0;border-bottom:1px solid ${C.linhas};font-family:${FONT};font-size:14px;color:${C.floresta}"`;
  const tdr = `align="right" ${td}`;
  const label = (l: PaymentPlan['lines'][number]) =>
    l.fraction === 1
      ? monthLabel(lang, l.from)
      : `${fmtDate(l.from, { day: 'numeric' }, loc)}–${fmtDate(l.to, { day: 'numeric', month: 'short', year: 'numeric' }, loc)}`;
  const rows = plan.lines.map((l) => `<tr><td ${td}>${esc(label(l))}${l.discountPercent ? ` <span style="color:#2FB97C;font-weight:700">−${l.discountPercent}%</span>` : ''}</td><td ${tdr}>${money(l.amount)}</td></tr>`).join('');
  return `<p style="margin:16px 0 6px"><strong>${L.c}:</strong> ${fmtDate(plan.contractStart, undefined, loc)} – ${fmtDate(plan.contractEnd, undefined, loc)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows}
<tr><td ${td}><strong>${L.tr}</strong></td><td ${tdr}><strong>${money(plan.rentTotal)}</strong></td></tr>
<tr><td ${td}>${L.avg}</td><td ${tdr}>${money(plan.averageMonthly)}</td></tr>
<tr><td ${td}>${L.d}</td><td ${tdr}>${money(plan.deposit)}</td></tr>
<tr><td ${td}>${L.a}</td><td ${tdr}>${money(plan.adminFee)}</td></tr></table>
<p style="font-size:13px;color:${C.cinza};margin:10px 0 0">${L.due}</p>`;
}

/** Small "key: value" list for internal emails. */
export function facts(rows: [string, string | null | undefined][]) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 12px">${rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:${C.cinza};font-size:13px;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:3px 0;font-size:14px">${esc(v)}</td></tr>`)
    .join('')}</table>`;
}

/** wa.me link from any phone format ("+351 912 …", "00351…"). Null if it doesn't look like a number. */
export function waLink(phone: string | null | undefined) {
  let d = String(phone ?? '').replace(/[^0-9+]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  d = d.replace(/^\+/, '');
  if (/^9\d{8}$/.test(d)) d = '351' + d; // Portuguese mobile without country code
  return d.length >= 9 ? `https://wa.me/${d}` : null;
}

/** Kept for older callers: plain branded wrapper. */
export const wrap = (inner: string, base = ENV.SITE_URL || '') => layout({ base, body: inner });
