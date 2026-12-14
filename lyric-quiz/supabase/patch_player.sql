create or replace function public.patch_match_player(p_match_id text, p_user_id text, p_patch jsonb)
returns void
language sql
as $$
    update multiplayer_matches
    set players = jsonb_set(players, array[p_user_id], coalesce(players->p_user_id, '{}'::jsonb) || p_patch)
    where id = p_match_id;
$$;
