-- Porta 85 — database schema (Supabase / Postgres)
-- Paste into Supabase → SQL Editor → Run. Safe to re-run (IF NOT EXISTS).
-- All access goes through the server (service role). RLS is on with no public policies.

create extension if not exists "pgcrypto";

-- Buildings: what the customer sees (optional grouping above Vivin properties)
create table if not exists buildings (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  address text,
  neighbourhood text,
  lat double precision,
  lng double precision,
  description_en text,
  description_pt text,
  has_elevator boolean,
  photos jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Properties: Vivin's operational unit (a house, or a floor of the studio building)
create table if not exists properties (
  id text primary key,                 -- Vivin propertyId
  building_id uuid references buildings(id) on delete set null,
  name text not null,
  address text,
  floor text,
  tags text[] not null default '{}',
  rooms_count int,
  bathrooms_count int,
  has_living_room boolean,
  description_en text,
  description_pt text,
  photos jsonb not null default '[]',
  vivin_raw jsonb,
  synced_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Units: what is booked (room, studio, apartment)
create table if not exists units (
  id text primary key,                 -- Vivin externalId: <propertyId> or <propertyId>_<roomId>
  property_id text references properties(id) on delete cascade,
  kind text not null default 'room' check (kind in ('room','studio','apartment')),
  slug text unique,
  title_en text,
  title_pt text,
  description_en text,
  description_pt text,
  capacity int not null default 1,
  size_m2 numeric,
  private_bathroom boolean,
  balcony boolean,
  bed_type text,
  light_view text,
  cycle text not null default 'fortnightly' check (cycle in ('fortnightly','monthly','daily')),
  stay_types text[] not null default '{semester,flex}',
  published boolean not null default false,
  featured boolean not null default false,
  photos jsonb not null default '[]',
  tags text[] not null default '{}',
  -- pricing from Vivin
  rent_type text not null default 'fixed' check (rent_type in ('fixed','variable')),
  base_rent numeric,
  rent_by_month jsonb,                 -- {"1": 600, ..., "12": 650}
  extra_per_tenant numeric,
  deposit numeric,
  admin_fee numeric,
  cleaning_fee numeric,
  bills_cap numeric,
  min_stay_months int,
  max_stay_months int,
  available_from date,
  status text,                         -- e.g. sold_out
  blocks jsonb not null default '[]',  -- [{"from":"2027-01-01","to":"2027-06-30","reason":"booking"}]
  vivin_raw jsonb,
  synced_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists units_property_idx on units(property_id);
create index if not exists units_published_idx on units(published);

create table if not exists discount_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  stay_type text not null default 'any',
  months int[] not null,
  percent numeric not null check (percent >= 0 and percent <= 100),
  scope text not null default 'all',   -- all | building:<id> | property:<id> | unit:<id>
  active boolean not null default true,
  valid_from date,
  valid_to date,
  created_at timestamptz not null default now()
);

create table if not exists admin_fee_rules (
  id uuid primary key default gen_random_uuid(),
  months int[] not null,
  amount numeric not null,
  created_at timestamptz not null default now()
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'booking' check (kind in ('booking','contact')),
  unit_id text references units(id) on delete set null,
  name text not null,
  email text not null,
  whatsapp text,
  check_in date,
  check_out date,
  stay_type text,
  persons int,
  profile text,                        -- student | professional
  organisation text,                   -- university or company
  heard_from text,
  message text,
  consent boolean not null default false,
  plan jsonb,                          -- payment plan snapshot at request time
  status text not null default 'new' check (status in ('new','contacted','booked','lost')),
  lost_reason text,
  notes text,
  utm jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_status_idx on leads(status, created_at desc);

create table if not exists lead_events (
  id bigserial primary key,
  lead_id uuid references leads(id) on delete cascade,
  actor text,
  event text not null,
  data jsonb,
  created_at timestamptz not null default now()
);

create table if not exists faqs (
  id uuid primary key default gen_random_uuid(),
  lang text not null default 'en',
  question text not null,
  answer text not null,
  position int not null default 0
);

create table if not exists settings (
  key text primary key,
  value jsonb not null
);

create table if not exists admins (
  email text primary key,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists sync_log (
  id bigserial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  units int,
  properties int,
  error text
);

alter table buildings enable row level security;
alter table properties enable row level security;
alter table units enable row level security;
alter table discount_rules enable row level security;
alter table admin_fee_rules enable row level security;
alter table leads enable row level security;
alter table lead_events enable row level security;
alter table faqs enable row level security;
alter table settings enable row level security;
alter table admins enable row level security;
alter table sync_log enable row level security;

-- Defaults
insert into settings(key, value) values
  ('notify_email', '"reservations@porta85.com"'),
  ('whatsapp', '"+351912736930"')
on conflict (key) do nothing;

insert into admin_fee_rules(months, amount)
select '{9}', 250 where not exists (select 1 from admin_fee_rules);

insert into admins(email, name) values ('reservations@porta85.com', 'Porta 85')
on conflict (email) do nothing;

-- Public storage bucket for photos
insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
on conflict (id) do nothing;

-- Only the server (service role) talks to these tables. Explicit grants so it works
-- even when "Grant API access to new tables automatically" is off.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
revoke all on all tables in schema public from anon, authenticated;
