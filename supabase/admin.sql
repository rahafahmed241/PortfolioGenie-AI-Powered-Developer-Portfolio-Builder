-- PortfolioGenie — admin panel rules.
-- Run ONCE in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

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
