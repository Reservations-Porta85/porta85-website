// Form of the "Para proprietários" page: saves the request (kind "owner"), stores photos privately and emails.
import type { APIRoute } from 'astro';
import { ENV } from '../../lib/env';
import { db, hasDb, getSetting } from '../../lib/data';
import { sendMail } from '../../lib/mail';
import { ownerInternal, ownerCustomer } from '../../lib/emails';

const BUCKET = 'owner-uploads';
const MAX_FILES = 8, MAX_BYTES = 8 * 1024 * 1024;

export const POST: APIRoute = async ({ request, redirect, url }) => {
  const f = await request.formData();
  const get = (k: string, max = 300) => String(f.get(k) ?? '').trim().slice(0, max);
  // only paths of this site ("//other.site" would send people elsewhere)
  const back = /^\/(?![\/\\])/.test(get('return')) ? get('return') : '/owners';
  const lang = get('lang') === 'pt' ? 'pt' : 'en';
  const pt = lang === 'pt';
  const fail = (msg: string) => redirect(`${back}?${new URLSearchParams({ error: msg })}#form`, 303);

  if (get('website')) return redirect(`${back}?sent=1#form`, 303); // honeypot
  const name = get('name', 120), email = get('email', 200), phone = get('phone', 40);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(pt ? 'Indique o seu nome e um email válido.' : 'Please enter your name and a valid email.');
  if (phone.replace(/\D/g, '').length < 9) return fail(pt ? 'Indique um número de telemóvel válido.' : 'Please enter a valid phone number.');
  if (get('consent') !== '1') return fail(pt ? 'Aceite a política de privacidade para podermos responder.' : 'Please accept the privacy policy so we can reply.');
  const listing = get('listing_url', 500);
  const details: Record<string, string | null> = {
    area: get('area', 200) || null,
    typology: /^T[0-5]\+?$/.test(get('typology')) ? get('typology') : null,
    furnished: ['yes', 'no', 'partly'].includes(get('furnished')) ? get('furnished') : null,
    available_from: /^\d{4}-\d{2}-\d{2}$/.test(get('available_from')) ? get('available_from') : null,
    listing_url: /^https?:\/\/\S+$/i.test(listing) ? listing : null,
    message: get('message', 3000) || null,
  };
  const files = f.getAll('photos').filter((x): x is File => x instanceof File && x.size > 0);
  if (files.length > MAX_FILES || files.some((x) => x.size > MAX_BYTES || !/^image\//.test(x.type))) {
    return fail(pt ? 'Envie até 8 fotografias (imagens até 8 MB cada).' : 'Please send up to 8 photos (images up to 8 MB each).');
  }

  let leadId = 'demo';
  const photos: string[] = [];
  if (hasDb()) {
    // photos go to a private bucket; the back office shows them with temporary links
    if (files.length) {
      await db().storage.createBucket(BUCKET, { public: false }).catch(() => {});
      const folder = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}`;
      for (const [i, file] of files.entries()) {
        const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
        const path = `${folder}/${i + 1}.${ext}`;
        const { error } = await db().storage.from(BUCKET).upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
        if (!error) photos.push(path);
      }
    }
    const base = { name, email, whatsapp: phone, message: details.message, consent: true };
    let r = await db().from('leads').insert({ ...base, kind: 'owner', details: { ...details, photos } }).select('id').single();
    if (r.error) {
      // database not updated yet (migration-003): keep the request as a contact, with everything in the message
      const text = ['[Proprietário]', ...Object.entries(details).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), photos.length ? `fotos: ${photos.join(', ')}` : ''].filter(Boolean).join('\n');
      r = await db().from('leads').insert({ ...base, kind: 'contact', stay_type: 'owner', message: text }).select('id').single();
      if (r.error) return fail(pt ? 'Ocorreu um erro. Tente de novo ou fale connosco no WhatsApp.' : 'Something went wrong. Please try again or write to us on WhatsApp.');
    }
    leadId = r.data!.id;
    await db().from('lead_events').insert({ lead_id: leadId, actor: 'website', event: 'created' });
  }

  const siteBase = ENV.SITE_URL || url.origin;
  const notify = await getSetting('notify_email', 'reservations@porta85.com');
  const ctx = { base: siteBase, lang: lang as 'en' | 'pt', name, email, phone, adminLink: `${siteBase}/admin/leads/${leadId}`, details, photos: photos.length };
  await sendMail({ to: notify, replyTo: email, ...ownerInternal(ctx) });
  await sendMail({ to: email, replyTo: notify, ...ownerCustomer(ctx) });
  return redirect(`${back}?sent=1#form`, 303);
};
