// Server-only configuration. On Cloudflare the values come from the Worker's secrets;
// locally from .dev.vars / .env through astro:env.
import * as astroEnv from 'astro:env/server';

let cf: Record<string, unknown> = {};
try {
  // @ts-ignore - provided by the Workers runtime
  const mod = await import('cloudflare:workers');
  cf = (mod as any).env ?? {};
} catch {
  cf = {};
}

const pick = (k: string): string | undefined => {
  const v = (cf as any)[k] ?? (astroEnv as any)[k] ?? (typeof process !== 'undefined' ? process.env?.[k] : undefined);
  return typeof v === 'string' && v.length ? v : undefined;
};

export const ENV = {
  get SUPABASE_URL() { return pick('SUPABASE_URL'); },
  get SUPABASE_SERVICE_ROLE_KEY() { return pick('SUPABASE_SERVICE_ROLE_KEY'); },
  get RESEND_API_KEY() { return pick('RESEND_API_KEY'); },
  get MAIL_FROM() { return pick('MAIL_FROM'); },
  get SITE_URL() { return pick('SITE_URL'); },
  get GITHUB_DISPATCH_TOKEN() { return pick('GITHUB_DISPATCH_TOKEN'); },
};
