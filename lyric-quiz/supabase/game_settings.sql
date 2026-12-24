alter table if exists public.multiplayer_matches
    add column if not exists settings jsonb not null default '{}'::jsonb;

alter table if exists public.fillyrics_sessions
    add column if not exists settings jsonb not null default '{}'::jsonb;

alter table if exists public.blindtest_sessions
    add column if not exists settings jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
