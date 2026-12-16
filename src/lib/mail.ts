import { ENV } from './env';
import { eur, fmtDate } from './search';
import type { PaymentPlan } from './pricing';

export async function sendMail(opts: { to: string; subject: string; html: string; replyTo?: string }) {
  if (!ENV.RESEND_API_KEY || !ENV.MAIL_FROM) {
    console.log('[mail:dry-run]', opts.to, opts.subject);
    return { ok: true, dryRun: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${ENV.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: ENV.MAIL_FROM, to: opts.to, subject: opts.subject, html: opts.html, reply_to: opts.replyTo }),
  });
  if (!res.ok) console.error('[mail] failed', res.status, await res.text());
  return { ok: res.ok };
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function planHtml(plan: PaymentPlan, lang: 'en' | 'pt' = 'en') {
  const L = lang === 'pt'
    ? { c: 'Contrato', tr: 'Total de renda', d: 'Caução (devolvida)', a: 'Taxa administrativa (única)', due: 'A caução e a taxa administrativa pagam-se até ao dia anterior ao check-in.' }
    : { c: 'Contract', tr: 'Total rent', d: 'Deposit (refundable)', a: 'Admin fee (one-off)', due: 'Deposit and admin fee are due by the day before check-in.' };
  const rows = plan.lines.map((l) => `<tr><td>${esc(l.label)}${l.discountPercent ? ` (−${l.discountPercent}%)` : ''}</td><td align="right">${eur(l.amount)}</td></tr>`).join('');
  const loc = lang === 'pt' ? 'pt-PT' : 'en-GB';
  return `<p><strong>${L.c}:</strong> ${fmtDate(plan.contractStart, undefined, loc)} – ${fmtDate(plan.contractEnd, undefined, loc)}</p>
<table cellpadding="4" style="border-collapse:collapse;font-size:14px">${rows}
<tr><td><strong>${L.tr}</strong></td><td align="right"><strong>${eur(plan.rentTotal)}</strong></td></tr>
<tr><td>${L.d}</td><td align="right">${eur(plan.deposit)}</td></tr>
<tr><td>${L.a}</td><td align="right">${eur(plan.adminFee)}</td></tr></table>
<p style="font-size:13px;color:#55665E">${L.due}</p>`;
}

export const wrap = (inner: string) => `<div style="font-family:Arial,sans-serif;color:#123A2B;max-width:600px">${inner}<p style="font-size:12px;color:#55665E;margin-top:24px">Porta 85 · GLC85 Consulting, Unipessoal Lda · reservations@porta85.com</p></div>`;
export { esc };
