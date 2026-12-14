-- PortfolioGenie — Supabase database setup.
-- Run this whole file ONCE in Supabase: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again: every statement checks before it creates.

-- ───────────────────────── Records ─────────────────────────
-- One table holds every collection of the app (portfolios, gallery, messages,
-- profiles).
--   shared = false  -> a private record, only its owner reads/writes it
--   shared = true   -> a shared record; visible_to decides who reads it:
--        'public'            anyone, signed in or not
--        'creator-and-admin' its creator and the app owner
--        'user:<uuid>'       that one user only; they may also update it
create table if not exists public.records (
  collection  text        not null,
  id          text        not null,
  shared      boolean     not null default false,
  owner_id    uuid                 default auth.uid(),
  visible_to  text,
  group_id    text,
  data        jsonb       not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (collection, shared, id)
);

create index if not exists records_owner_idx      on public.records (collection, shared, owner_id);
create index if not exists records_updated_idx    on public.records (collection, shared, updated_at desc);
create index if not exists records_visible_to_idx on public.records (visible_to);

-- ───────────────────────── App settings ─────────────────────────
create table if not exists public.app_config (
  key   text primary key,
  value jsonb not null
);

insert into public.app_config (key, value)
values ('signup', '{"signup":"anyone","signupRoles":["member"],"defaultRole":"member"}')
on conflict (key) do nothing;

-- ───────────────────────── Helpers ─────────────────────────
-- The app owner is the account whose app_metadata.role is 'owner'
-- (set by the import script or by /api/team for OWNER_HANDLE).
create or replace function public.is_app_owner()
returns boolean
language sql stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'owner', false)
$$;

-- Shallow merge (db.update): top-level keys of p_patch replace
-- the stored ones, everything else is kept. Runs with the caller's rights, so
-- the row-level rules below still decide who may change what.
create or replace function public.merge_record(p_collection text, p_shared boolean, p_id text, p_patch jsonb)
returns setof public.records
language sql
security invoker
as $$
  update public.records
     set data = data || coalesce(p_patch, '{}'::jsonb),
         updated_at = now()
   where collection = p_collection and shared = p_shared and id = p_id
  returning *;
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before update on public.records
for each row execute function public.touch_updated_at();

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.records    enable row level security;
alter table public.app_config enable row level security;

drop policy if exists "private: owner only"       on public.records;
drop policy if exists "shared: read"              on public.records;
drop policy if exists "shared: create"            on public.records;
drop policy if exists "shared: change"            on public.records;
drop policy if exists "shared: delete"            on public.records;

create policy "private: owner only" on public.records
  for all
  using      (shared = false and owner_id = auth.uid())
  with check (shared = false and owner_id = auth.uid());

-- Who reads a shared row:
--   'public'            everyone
--   'user:<id>'         only that person — NOT its writer (each side of a conversation
--                       gets its own copy, so nobody reads a copy meant for the other)
--   'creator-and-admin' its writer and the app owner
--   anything else       its writer
create policy "shared: read" on public.records
  for select
  using (
    shared = true and (
      visible_to = 'public'
      or visible_to = 'user:' || auth.uid()::text
      or (owner_id = auth.uid() and coalesce(visible_to, '') not like 'user:%')
      or (visible_to = 'creator-and-admin' and public.is_app_owner())
      or (visible_to = 'group' and auth.uid() is not null)
    )
  );

-- Signed-in people create shared rows as themselves. Visitors without an account
-- may only leave a message for a portfolio owner (src/rules.json: messages by anyone).
create policy "shared: create" on public.records
  for insert
  with check (
    shared = true and (
      (auth.uid() is not null and owner_id = auth.uid())
      or (collection = 'messages' and owner_id is null)
    )
  );

-- Changes and deletes follow reading: the reader of a 'user:' copy, or the writer of anything else.
create policy "shared: change" on public.records
  for update
  using (
    shared = true and (
      visible_to = 'user:' || auth.uid()::text
      or (owner_id = auth.uid() and coalesce(visible_to, '') not like 'user:%')
    )
  );

create policy "shared: delete" on public.records
  for delete
  using (
    shared = true and (
      visible_to = 'user:' || auth.uid()::text
      or (owner_id = auth.uid() and coalesce(visible_to, '') not like 'user:%')
    )
  );

drop policy if exists "config: anyone reads" on public.app_config;
drop policy if exists "config: owner writes" on public.app_config;
create policy "config: anyone reads" on public.app_config for select using (true);
create policy "config: owner writes" on public.app_config for all
  using (public.is_app_owner()) with check (public.is_app_owner());

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.records    to anon, authenticated;
grant select, insert, update, delete on public.app_config to anon, authenticated;
grant execute on function public.merge_record(text, boolean, text, jsonb) to anon, authenticated;
grant execute on function public.is_app_owner() to anon, authenticated;
-- The server functions (and the import script) use the service-role key.
grant usage on schema public to service_role;
grant all on public.records, public.app_config to service_role;
grant execute on all functions in schema public to service_role;

-- ───────────────────────── Live updates ─────────────────────────
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'records'
  ) then
    alter publication supabase_realtime add table public.records;
  end if;
end $$;

-- ───────────────────────── File storage ─────────────────────────
-- One public bucket for pictures, logos, uploaded PDFs and generated PDFs.
insert into storage.buckets (id, name, public, file_size_limit)
values ('app-files', 'app-files', true, 52428800)
on conflict (id) do update set public = true;

drop policy if exists "app-files: anyone uploads" on storage.objects;
drop policy if exists "app-files: anyone reads"   on storage.objects;
create policy "app-files: anyone uploads" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'app-files' and (storage.foldername(name))[1] = 'uploads');
create policy "app-files: anyone reads" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'app-files');

-- ───────────────────────── Admin panel ─────────────────────────

-- Site-wide settings and the owner's own templates live in collections whose name
-- starts with "site_". Everyone may read them; only the app owner may write them.
drop policy if exists "site: owner writes (insert)" on public.records;
drop policy if exists "site: owner writes (update)" on public.records;
drop policy if exists "site: owner writes (delete)" on public.records;

create policy "site: owner writes (insert)" on public.records
  as restrictive for insert
  with check (collection not like 'site\_%' or public.is_app_owner());

create policy "site: owner writes (update)" on public.records
  as restrictive for update
  using (collection not like 'site\_%' or public.is_app_owner());

create policy "site: owner writes (delete)" on public.records
  as restrictive for delete
  using (collection not like 'site\_%' or public.is_app_owner());

-- The owner moderates Explore: feature, hide or remove any published portfolio.
drop policy if exists "gallery: owner moderates" on public.records;
drop policy if exists "gallery: owner removes" on public.records;

create policy "gallery: owner moderates" on public.records
  for update
  using (shared = true and collection = 'gallery' and public.is_app_owner());

create policy "gallery: owner removes" on public.records
  for delete
  using (shared = true and collection = 'gallery' and public.is_app_owner());
