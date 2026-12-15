create table if not exists public.fillyrics_sessions (
    session_id text primary key,
    user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    selected_artists jsonb not null,
    created_at timestamptz not null default now()
);

create index if not exists fillyrics_sessions_user_created_idx
    on public.fillyrics_sessions (user_id, created_at desc);

alter table public.fillyrics_sessions enable row level security;

drop policy if exists "fillyrics_sessions_select_own" on public.fillyrics_sessions;
create policy "fillyrics_sessions_select_own"
    on public.fillyrics_sessions for select to authenticated
    using (user_id = auth.uid());

drop policy if exists "fillyrics_sessions_insert_own" on public.fillyrics_sessions;
create policy "fillyrics_sessions_insert_own"
    on public.fillyrics_sessions for insert to authenticated
    with check (user_id = auth.uid());
