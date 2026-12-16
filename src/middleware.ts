import { defineMiddleware } from 'astro:middleware';
import { currentAdmin } from './lib/auth';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname;
  if (path.startsWith('/admin') && !path.startsWith('/admin/login')) {
    const admin = await currentAdmin(ctx.cookies);
    if (!admin) return ctx.redirect('/admin/login', 302);
    ctx.locals.admin = admin;
  }
  const res = await next();
  if (path.startsWith('/admin')) res.headers.set('X-Robots-Tag', 'noindex');
  return res;
});
