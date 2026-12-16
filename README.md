# Porta 85 — website and back office

Astro (server rendering) on Cloudflare Workers, Supabase (Postgres, auth, photo storage), Resend (email).
Prices and availability come from the Vivin Partner API (read-only), synced every 30 min by a GitHub Action.

## Run locally
    npm install
    cp .env.example .env   # fill in the values (never commit them)
    npm run dev            # http://localhost:4321
Without Supabase values the site runs on anonymised demo data (src/data-demo.json).

## Tests
    npm test               # pricing and payment plan engine

## First setup
1. Supabase: SQL Editor → run supabase/schema.sql. Authentication → Users → Add user (the admin emails listed in the `admins` table).
2. GitHub → Settings → Secrets and variables → Actions: VIVIN_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, MAIL_FROM.
3. Cloudflare → Workers & Pages → Create application → Import a repository. Build command `npx cf build`, deploy command `npx cf deploy --prebuilt`. Then Settings → Variables and Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, MAIL_FROM, SITE_URL (as secrets).

## Loading the portfolio
Back office → Importar conteúdos: properties.csv, units.csv, then photos named CODE__01.jpg.
Only units with publish = sim appear on the site.

## Where things are
- src/lib/pricing.ts — contract dates, monthly prices (beyond 12 months = highest month), payment plan
- src/lib/search.ts — search, ordering, near matches (31 days)
- src/pages — public pages; src/pages/admin — back office; src/pages/api/lead.ts — requests and emails
- scripts/sync-vivin.mjs — Vivin → Supabase sync
