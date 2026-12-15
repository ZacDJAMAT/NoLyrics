-- Diagnostic: list current policies on lyrics_cache.
-- select policyname, permissive, roles, cmd, qual, with_check
--   from pg_policies where schemaname = 'public' and tablename = 'lyrics_cache';
--
-- NOTE: if restrictive policies or policies relying on is_anonymous exist
-- (they block anonymous users from reading/writing the cache), drop them manually:
--   drop policy "<name>" on public.lyrics_cache;

alter table public.lyrics_cache enable row level security;

drop policy if exists "lyrics_cache_select_all" on public.lyrics_cache;
create policy "lyrics_cache_select_all"
    on public.lyrics_cache for select to anon, authenticated
    using (true);

drop policy if exists "lyrics_cache_insert_authenticated" on public.lyrics_cache;
create policy "lyrics_cache_insert_authenticated"
    on public.lyrics_cache for insert to authenticated
    with check (true);
