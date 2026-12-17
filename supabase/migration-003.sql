-- Porta 85 · migration 003: requests from property owners ("Para proprietários" page)
alter table leads drop constraint if exists leads_kind_check;
alter table leads add constraint leads_kind_check check (kind in ('booking','contact','owner'));
alter table leads add column if not exists details jsonb;

-- private storage for the photos owners send with the form (only the back office can see them)
insert into storage.buckets (id, name, public) values ('owner-uploads', 'owner-uploads', false)
on conflict (id) do nothing;
