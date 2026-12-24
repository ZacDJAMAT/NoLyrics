import { supabase } from './supabase';
import { MultiplayerMatch, PlayerState, Song } from '../types';

const patchPlayer = async (
    matchId: string,
    userId: string,
    patch: Partial<PlayerState>
): Promise<void> => {
    const { error } = await supabase.rpc('patch_match_player', {
        p_match_id: matchId,
        p_user_id: userId,
        p_patch: patch,
    });
    if (!error) return;

    const { data: match } = await supabase
        .from('multiplayer_matches')
        .select('players')
        .eq('id', matchId)
        .single();
    if (!match) return;

    const players = match.players as Record<string, PlayerState>;
    if (players[userId]) {
        players[userId] = { ...players[userId], ...patch };
        await supabase.from('multiplayer_matches').update({ players }).eq('id', matchId);
    }
};

export { patchPlayer };

export const createMatch = async (
    hostId: string,
    hostUsername: string,
    playlist: Song[],
    artistsSelection: any[],
    idPrefix: string = 'match',
    settings?: object
): Promise<string | null> => {
    const matchId = `${idPrefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const initialPlayers: Record<string, PlayerState> = {
        [hostId]: {
            id: hostId,
            username: hostUsername,
            score: 0,
            has_finished: false,
            has_abandoned: false,
            last_answered_round: -1,
        },
    };

    try {
        const row = {
            id: matchId,
            host_id: hostId,
            playlist: playlist,
            artists_selection: artistsSelection,
            players: initialPlayers,
            status: 'waiting',
        };
        let { error } = await supabase
            .from('multiplayer_matches')
            .insert([settings ? { ...row, settings } : row]);

        if (settings && error && (error.code === '42703' || error.code === 'PGRST204')) {
            ({ error } = await supabase.from('multiplayer_matches').insert([row]));
        }

        if (error) throw error;
        return matchId;
    } catch (err) {
        console.error('Erreur lors de la création du match :', err);
        return null;
    }
};

export const joinMatch = async (
    matchId: string,
    userId: string,
    username: string
): Promise<boolean> => {
    try {
        const { data: match } = await supabase
            .from('multiplayer_matches')
            .select('players')
            .eq('id', matchId)
            .single();

        if (!match) return false;

        const players = match.players as Record<string, PlayerState>;

        if (players[userId]) {
            if (players[userId].has_abandoned)
                await patchPlayer(matchId, userId, { has_abandoned: false });
            return true;
        }

        const newPlayer: PlayerState = {
            id: userId,
            username: username,
            score: 0,
            has_finished: false,
            has_abandoned: false,
            last_answered_round: -1,
        };

        const { error: rpcError } = await supabase.rpc('patch_match_player', {
            p_match_id: matchId,
            p_user_id: userId,
            p_patch: newPlayer,
        });
        if (!rpcError) return true;

        players[userId] = newPlayer;
        const { error } = await supabase
            .from('multiplayer_matches')
            .update({ players })
            .eq('id', matchId);

        if (error) throw error;
        return true;
    } catch (err) {
        console.error('Erreur lors de la connexion au match :', err);
        return false;
    }
};

export const updateMatchScore = async (
    matchId: string,
    userId: string,
    newScore: number
): Promise<void> => {
    try {
        await patchPlayer(matchId, userId, { score: newScore });
    } catch (err) {
        console.error('Erreur lors de la mise à jour du score :', err);
    }
};

export const abandonMatch = async (matchId: string, userId: string): Promise<void> => {
    try {
        await patchPlayer(matchId, userId, { has_abandoned: true });
    } catch (err) {
        console.error("Erreur lors de l'abandon :", err);
    }
};

export const setPlayerFinished = async (matchId: string, userId: string): Promise<void> => {
    try {
        await patchPlayer(matchId, userId, { has_finished: true });

        const { data: match } = await supabase
            .from('multiplayer_matches')
            .select('players, status')
            .eq('id', matchId)
            .single();
        if (!match) return;

        const players = match.players as Record<string, PlayerState>;

        const allPlayersList = Object.values(players);

        const activePlayers = allPlayersList.filter((p) => !p.has_abandoned);
        const allFinished = activePlayers.every((p) => p.has_finished);

        if (allFinished && activePlayers.length > 0) {
            await supabase
                .from('multiplayer_matches')
                .update({ status: 'finished' })
                .eq('id', matchId);
        }
    } catch (err) {
        console.error('Erreur setPlayerFinished:', err);
    }
};

export const startMatch = async (
    matchId: string,
    firstRoundSeconds: number = 25,
    firstRoundStatus: 'playing' | 'transition' = 'playing'
): Promise<void> => {
    try {
        const endsAt = new Date();
        endsAt.setSeconds(endsAt.getSeconds() + firstRoundSeconds);

        await supabase
            .from('multiplayer_matches')
            .update({
                status: 'playing',
                started_at: new Date().toISOString(),

                sync_round_index: 0,
                sync_round_status: firstRoundStatus,
                sync_round_ends_at: endsAt.toISOString(),
            })
            .eq('id', matchId);
    } catch (err) {
        console.error('Erreur startMatch:', err);
    }
};

export const setRematchId = async (matchId: string, newMatchId: string): Promise<void> => {
    try {
        await supabase
            .from('multiplayer_matches')
            .update({ rematch_id: newMatchId })
            .eq('id', matchId);
    } catch (err) {
        console.error('Erreur setRematchId:', err);
    }
};

export const subscribeToMatch = (matchId: string, onUpdate: (match: MultiplayerMatch) => void) => {
    const channel = supabase
        .channel(`match_${matchId}`)
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'multiplayer_matches',
                filter: `id=eq.${matchId}`,
            },
            (payload) => onUpdate(payload.new as MultiplayerMatch)
        )
        .subscribe();

    return () => {
        supabase.removeChannel(channel);
    };
};

export const forceFinishMatch = async (matchId: string): Promise<void> => {
    try {
        await supabase
            .from('multiplayer_matches')
            .update({ status: 'finished' })
            .eq('id', matchId)
            .eq('status', 'playing');
    } catch (err) {
        console.error('Erreur forceFinishMatch:', err);
    }
};

export const updateMatchSync = async (
    matchId: string,
    newIndex: number,
    newStatus: 'playing' | 'transition',
    durationSeconds: number
): Promise<boolean> => {
    try {
        const endsAt = new Date();
        endsAt.setSeconds(endsAt.getSeconds() + durationSeconds);

        const { error } = await supabase
            .from('multiplayer_matches')
            .update({
                sync_round_index: newIndex,
                sync_round_status: newStatus,
                sync_round_ends_at: endsAt.toISOString(),
            })
            .eq('id', matchId);
        if (error) throw error;
        return true;
    } catch (err) {
        console.error('Erreur updateMatchSync:', err);
        return false;
    }
};

export const finishMatch = async (matchId: string): Promise<boolean> => {
    try {
        const { error } = await supabase
            .from('multiplayer_matches')
            .update({ status: 'finished' })
            .eq('id', matchId);
        if (error) throw error;
        return true;
    } catch (err) {
        console.error('Erreur finishMatch:', err);
        return false;
    }
};

export const getRoundDriverId = (match: MultiplayerMatch | null): string | null => {
    if (!match) return null;
    const host = match.players[match.host_id];
    if (host && !host.has_abandoned) return host.id ?? match.host_id;
    const ids = Object.values(match.players)
        .filter((p) => !p.has_abandoned)
        .map((p) => p.id)
        .sort();
    return ids[0] ?? null;
};

export const recordPlayerGuess = async (
    matchId: string,
    userId: string,
    newScore: number,
    roundIndex: number
): Promise<void> => {
    try {
        await patchPlayer(matchId, userId, { score: newScore, last_answered_round: roundIndex });
    } catch (err) {
        console.error('Erreur recordPlayerGuess:', err);
    }
};
