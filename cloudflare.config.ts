import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from '@astrojs/cloudflare/entrypoints/server' with { type: 'cf-worker' };

// Secrets (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, MAIL_FROM, SITE_URL)
// are set in the Cloudflare dashboard (Worker → Settings → Variables and Secrets), never here.
export default defineConfig({
  worker: {
    name: 'porta85-website',
    compatibilityDate: '2026-12-10',
    compatibilityFlags: ['global_fetch_strictly_public'],
    entrypoint,
    env: {
      ASSETS: bindings.assets(),
    },
    observability: { enabled: true },
  },
});
