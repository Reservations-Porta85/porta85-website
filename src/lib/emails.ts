// Porta 85 — email contents (booking request and contact message, internal + customer).
// Used by the lead endpoint and by the preview page in the back office.
import { layout, button, facts, waLink, planHtml, esc } from './mail';
import { fmtDate } from './search';
import { ptTitle } from './i18n';
import type { PaymentPlan } from './pricing';
import type { Unit } from './data';

export interface EmailCtx {
  base: string; lang: 'en' | 'pt'; name: string; email: string; phone?: string | null; message?: string | null;
  profile?: string | null; organisation?: string | null; heard?: string | null; adminLink: string;
}
export interface BookingCtx extends EmailCtx { unit: Unit; plan: PaymentPlan; checkIn: string; checkOut: string; persons: number; stay: string | null }
type Mail = { subject: string; html: string };

function common(c: EmailCtx) {
  const { base, lang, name, email } = c;
  const pt = lang === 'pt';
  const first = esc(name.split(' ')[0]);
  const wa = waLink(c.phone);
  const whatsappUs = 'https://wa.me/351912736930';
  const internalButtons = `<p style="margin:18px 0 0">${button(c.adminLink, 'Abrir no back office')}${wa ? button(wa, 'WhatsApp ao cliente', 'green') : ''}${button(`mailto:${email}`, 'Responder por email', 'light')}</p>`;
  return { base, lang, name, email, pt, first, whatsappUs, internalButtons };
}
function bookingCommon(c: BookingCtx) {
  const x = common(c);
  const { unit, checkIn, checkOut, persons } = c;
  const unitUrl = `${x.base}${x.pt ? '/pt' : ''}/rooms/${unit.slug}?in=${checkIn}&out=${checkOut}${persons > 1 ? `&persons=${persons}` : ''}`;
  const unitTitle = x.pt ? (unit.title_pt || ptTitle(unit.title)) : unit.title;
  return { ...x, unitUrl, unitTitle };
}

export function bookingInternal(c: BookingCtx): Mail {
  const { base, lang, name, email, unitUrl, internalButtons } = bookingCommon(c);
  const { unit, plan, checkIn, checkOut, persons, stay } = c;
  const row = { whatsapp: c.phone, message: c.message, profile: c.profile, organisation: c.organisation, heard_from: c.heard };
  return {
      subject: `[Novo pedido] ${unit.code ?? unit.id} · ${fmtDate(checkIn, undefined, 'pt-PT')} → ${fmtDate(checkOut, undefined, 'pt-PT')} · ${name}`,
      html: layout({ base, internal: true, preheader: `${name} pediu ${unit.code ?? unit.title}`, body: `
<h1 style="font-size:22px;margin:0 0 4px">Novo pedido de reserva</h1>
<p style="margin:0 0 8px;color:#55665E">${esc(unit.title)} · <a href="${esc(unitUrl)}" style="color:#123A2B">ver no site</a></p>
${facts([
  ['Nome', name], ['Email', email], ['Telemóvel', row.whatsapp], ['Unit', unit.code ?? unit.id],
  ['Datas', `${fmtDate(checkIn, undefined, 'pt-PT')} → ${fmtDate(checkOut, undefined, 'pt-PT')}`], ['Pessoas', String(persons)],
  ['Estadia', stay], ['Idioma', lang.toUpperCase()], ['Perfil', row.profile], ['Organização', row.organisation], ['Conheceu por', row.heard_from],
])}
${row.message ? `<p style="background:#F7FAF8;border-radius:12px;padding:12px 14px;margin:0 0 8px">${esc(row.message)}</p>` : ''}
${planHtml(plan, 'pt')}${internalButtons}` }),
    };
}

export function bookingCustomer(c: BookingCtx): Mail {
  const { base, lang, pt, first, whatsappUs, unitUrl, unitTitle } = bookingCommon(c);
  const { plan } = c;
  return {
      subject: pt ? `Recebemos o teu pedido – ${unitTitle}` : `We've received your request – ${unitTitle}`,
      html: layout({ base, lang, preheader: pt ? 'Respondemos em 24 horas úteis.' : "We'll reply within 24 working hours.", body: pt ? `
<h1 style="font-size:22px;margin:0 0 12px">Obrigado, ${first}!</h1>
<p style="margin:0 0 8px">Recebemos o teu pedido para <strong>${esc(unitTitle)}</strong> e respondemos em 24 horas úteis.</p>
<p style="margin:0 0 8px">Isto ainda é um pedido, não uma reserva: <strong>não há nada a pagar agora</strong>. Fica aqui o resumo do que viste no site.</p>
${planHtml(plan, 'pt')}${plan.studentDiscount ? '<p style="font-size:13px;background:#FFF6D8;border-radius:10px;padding:8px 10px;margin:10px 0 0">Desconto de estudante: vamos pedir-te o certificado de matrícula antes do contrato.</p>' : ''}
<p style="margin:18px 0 0">${button(unitUrl, 'Ver o quarto')}${button(whatsappUs, 'Falar no WhatsApp', 'green')}</p>
<p style="margin:18px 0 0">Se tiveres alguma dúvida, basta responder a este email.<br>Até breve,<br>Equipa Porta 85</p>` : `
<h1 style="font-size:22px;margin:0 0 12px">Thank you, ${first}!</h1>
<p style="margin:0 0 8px">We've received your request for <strong>${esc(unitTitle)}</strong> and will get back to you within 24 working hours.</p>
<p style="margin:0 0 8px">This is a request, not a booking yet: <strong>there's nothing to pay now</strong>. Here's a summary of what you saw on the website.</p>
${planHtml(plan, 'en')}${plan.studentDiscount ? '<p style="font-size:13px;background:#FFF6D8;border-radius:10px;padding:8px 10px;margin:10px 0 0">Student discount: we will ask you for your enrolment certificate before the contract.</p>' : ''}
<p style="margin:18px 0 0">${button(unitUrl, 'See the room')}${button(whatsappUs, 'Chat on WhatsApp', 'green')}</p>
<p style="margin:18px 0 0">If you have any question, just reply to this email.<br>See you soon,<br>The Porta 85 team</p>` }),
    };
}

export function contactInternal(c: EmailCtx): Mail {
  const { base, lang, name, email, internalButtons } = common(c);
  const row = { whatsapp: c.phone, message: c.message };
  return {
      subject: `[Contacto] ${name}`,
      html: layout({ base, internal: true, preheader: (row.message ?? '').slice(0, 90), body: `
<h1 style="font-size:22px;margin:0 0 8px">Nova mensagem pelo site</h1>
${facts([['Nome', name], ['Email', email], ['Telemóvel', row.whatsapp], ['Idioma', lang.toUpperCase()]])}
${row.message ? `<p style="background:#F7FAF8;border-radius:12px;padding:12px 14px;margin:0 0 8px;white-space:pre-line">${esc(row.message)}</p>` : ''}${internalButtons}` }),
    };
}

export function contactCustomer(c: EmailCtx): Mail {
  const { base, lang, pt, first, whatsappUs } = common(c);
  return {
      subject: pt ? 'Recebemos a tua mensagem – Porta 85' : "We've received your message – Porta 85",
      html: layout({ base, lang, body: pt ? `
<h1 style="font-size:22px;margin:0 0 12px">Obrigado, ${first}!</h1>
<p style="margin:0 0 8px">Recebemos a tua mensagem e respondemos em 24 horas úteis. Se for urgente, fala connosco no WhatsApp.</p>
<p style="margin:18px 0 0">${button(whatsappUs, 'Falar no WhatsApp', 'green')}${button(base + '/pt/rooms', 'Ver quartos', 'light')}</p>
<p style="margin:18px 0 0">Até breve,<br>Equipa Porta 85</p>` : `
<h1 style="font-size:22px;margin:0 0 12px">Thank you, ${first}!</h1>
<p style="margin:0 0 8px">We've received your message and will reply within 24 working hours. If it's urgent, chat with us on WhatsApp.</p>
<p style="margin:18px 0 0">${button(whatsappUs, 'Chat on WhatsApp', 'green')}${button(base + '/rooms', 'See rooms', 'light')}</p>
<p style="margin:18px 0 0">See you soon,<br>The Porta 85 team</p>` }),
    };
}

export interface OwnerCtx { base: string; lang: 'en' | 'pt'; name: string; email: string; phone: string; adminLink: string; details: Record<string, string | null>; photos: number }

const OWNER_LABELS: Record<string, string> = { area: 'Morada / zona', typology: 'Tipologia', furnished: 'Mobilada', available_from: 'Disponível a partir de', listing_url: 'Anúncio' };
const FURN_PT: Record<string, string> = { yes: 'Sim', no: 'Não', partly: 'Parcialmente' };

export function ownerInternal(c: OwnerCtx): Mail {
  const wa = waLink(c.phone);
  const d = c.details;
  return {
    subject: `[Proprietário] ${d.typology ?? ''} ${d.area ?? ''} · ${c.name}`.replace(/\s+/g, ' '),
    html: layout({ base: c.base, internal: true, preheader: `${c.name} quer arrendar uma casa`, body: `
<h1 style="font-size:22px;margin:0 0 8px">Novo contacto de proprietário</h1>
${facts([
  ['Nome', c.name], ['Telemóvel', c.phone], ['Email', c.email],
  ...Object.entries(OWNER_LABELS).map(([k, l]) => [l, k === 'furnished' ? FURN_PT[d[k] ?? ''] ?? d[k] : d[k]] as [string, string | null]),
  ['Fotografias', c.photos ? `${c.photos} (ver no back office)` : null], ['Idioma', c.lang.toUpperCase()],
])}
${d.message ? `<p style="background:#F7FAF8;border-radius:12px;padding:12px 14px;margin:0 0 8px;white-space:pre-line">${esc(d.message)}</p>` : ''}
<p style="margin:18px 0 0">${button(c.adminLink, 'Abrir no back office')}${wa ? button(wa, 'WhatsApp ao proprietário', 'green') : ''}${d.listing_url ? button(d.listing_url, 'Ver anúncio', 'light') : ''}</p>` }),
  };
}

export function ownerCustomer(c: OwnerCtx): Mail {
  const first = esc(c.name.split(' ')[0]);
  const pt = c.lang === 'pt';
  return {
    subject: pt ? 'Recebemos os dados da sua casa – Porta 85' : "We've received your home's details – Porta 85",
    html: layout({ base: c.base, lang: c.lang, body: pt ? `
<h1 style="font-size:22px;margin:0 0 12px">Obrigado, ${first}!</h1>
<p style="margin:0 0 8px">Recebemos os dados da sua casa. Vamos analisá-los e entramos em contacto consigo em 24 horas úteis para combinar os próximos passos.</p>
<p style="margin:0 0 8px">Se quiser acrescentar alguma informação ou fotografias, basta responder a este email.</p>
<p style="margin:18px 0 0">${button('https://wa.me/351912736930', 'Falar no WhatsApp', 'green')}</p>
<p style="margin:18px 0 0">Com os melhores cumprimentos,<br>Equipa Porta 85</p>` : `
<h1 style="font-size:22px;margin:0 0 12px">Thank you, ${first}!</h1>
<p style="margin:0 0 8px">We've received your home's details. We'll review them and get in touch within 24 working hours to arrange the next steps.</p>
<p style="margin:0 0 8px">If you'd like to add any information or photos, just reply to this email.</p>
<p style="margin:18px 0 0">${button('https://wa.me/351912736930', 'Chat on WhatsApp', 'green')}</p>
<p style="margin:18px 0 0">Best regards,<br>The Porta 85 team</p>` }),
  };
}
