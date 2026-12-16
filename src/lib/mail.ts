import { RESEND_API_KEY, MAIL_FROM } from 'astro:env/server';
import { eur, fmtDate } from './search';
import type { PaymentPlan } from './pricing';

export async function sendMail(opts: { to: string; subject: string; html: string; replyTo?: string }) {
  if (!RESEND_API_KEY || !MAIL_FROM) {
    console.log('[mail:dry-run]', opts.to, opts.subject);
    return { ok: true, dryRun: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: MAIL_FROM, to: opts.to, subject: opts.subject, html: opts.html, reply_to: opts.replyTo }),
  });
  if (!res.ok) console.error('[mail] failed', res.status, await res.text());
  return { ok: res.ok };
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function planHtml(plan: PaymentPlan) {
  const rows = plan.lines.map((l) => `<tr><td>${esc(l.label)}${l.discountPercent ? ` (−${l.discountPercent}%)` : ''}</td><td align="right">${eur(l.amount)}</td></tr>`).join('');
  return `<p><strong>Contract:</strong> ${fmtDate(plan.contractStart)} – ${fmtDate(plan.contractEnd)}</p>
<table cellpadding="4" style="border-collapse:collapse;font-size:14px">${rows}
<tr><td><strong>Total rent</strong></td><td align="right"><strong>${eur(plan.rentTotal)}</strong></td></tr>
<tr><td>Deposit (refundable)</td><td align="right">${eur(plan.deposit)}</td></tr>
<tr><td>Admin fee (one-off)</td><td align="right">${eur(plan.adminFee)}</td></tr></table>
<p style="font-size:13px;color:#55665E">Deposit and admin fee are due by the day before check-in.</p>`;
}

export const wrap = (inner: string) => `<div style="font-family:Arial,sans-serif;color:#123A2B;max-width:600px">${inner}<p style="font-size:12px;color:#55665E;margin-top:24px">Porta 85 · GLC85 Consulting, Unipessoal Lda · reservations@porta85.com</p></div>`;
export { esc };
