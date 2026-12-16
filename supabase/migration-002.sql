-- Migration 002: Vivin codes (e.g. ABR15_1_3) and neighbourhood. Safe to re-run.
alter table units add column if not exists code text;
alter table units add column if not exists couples_allowed boolean;
alter table properties add column if not exists code text;
alter table properties add column if not exists neighbourhood text;
create index if not exists units_code_idx on units(code);
create index if not exists properties_code_idx on properties(code);
grant all on all tables in schema public to service_role;
-- Values that come from Vivin are kept apart from manual overrides (title_en, photos, kind, description_en):
-- the site shows the override when it exists, otherwise the Vivin value.
alter table units add column if not exists vivin_title text;
alter table units add column if not exists vivin_kind text;
alter table units add column if not exists vivin_photos jsonb not null default '[]';
alter table properties add column if not exists vivin_description text;
alter table properties add column if not exists vivin_photos jsonb not null default '[]';
alter table units alter column kind drop not null;
alter table units alter column kind drop default;
alter table units drop constraint if exists units_kind_check;
alter table units add constraint units_kind_check check (kind is null or kind in ('room','studio','apartment'));
