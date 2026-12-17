import { defineMiddleware } from 'astro:middleware';
import { currentAdmin } from './lib/auth';
import { clearUnitsCache } from './lib/data';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname;
  if (path.startsWith('/admin') && !path.startsWith('/admin/login')) {
    const admin = await currentAdmin(ctx.cookies);
    if (!admin) return ctx.redirect('/admin/login', 302);
    ctx.locals.admin = admin;
    if (ctx.request.method === 'POST') clearUnitsCache(); // back-office edits show up straight away on this instance
  }
  const res = await next();
  if (path.startsWith('/admin')) res.headers.set('X-Robots-Tag', 'noindex');
  // basic browser protections: no framing by other sites, no MIME sniffing, limited referrer
  try {
    res.headers.set('X-Frame-Options', 'SAMEORIGIN');
    res.headers.set('X-Content-Type-Options', 'nosniff');
    res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  } catch { /* some redirect responses have read-only headers */ }
  return res;
});
