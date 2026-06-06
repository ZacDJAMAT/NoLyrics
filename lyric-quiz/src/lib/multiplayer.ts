import { supabase } from './supabase';
import { MultiplayerMatch, PlayerState, Song } from '../types';

export const createMatch = async (
    hostId: string,
    hostUsername: string,
    playlist: Song[],
    artistsSelection: any[]
): Promise<string | null> => {
    const matchId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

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
        const { error } = await supabase.from('multiplayer_matches').insert([
            {
                id: matchId,
                host_id: hostId,
                playlist: playlist,
                artists_selection: artistsSelection,
                players: initialPlayers,
                status: 'waiting',
            },
        ]);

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

        if (players[userId]) return true;

        players[userId] = {
            id: userId,
            username: username,
            score: 0,
            has_finished: false,
            has_abandoned: false,
            last_answered_round: -1,
        };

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
        const { data: match } = await supabase
            .from('multiplayer_matches')
            .select('players')
            .eq('id', matchId)
            .single();
        if (!match) return;

        const players = match.players as Record<string, PlayerState>;
        if (players[userId]) {
            players[userId].score = newScore;
            await supabase.from('multiplayer_matches').update({ players }).eq('id', matchId);
        }
    } catch (err) {
        console.error('Erreur lors de la mise à jour du score :', err);
    }
};

export const abandonMatch = async (matchId: string, userId: string): Promise<void> => {
    try {
        const { data: match } = await supabase
            .from('multiplayer_matches')
            .select('players')
            .eq('id', matchId)
            .single();
        if (!match) return;

        const players = match.players as Record<string, PlayerState>;
        if (players[userId]) {
            players[userId].has_abandoned = true;
            await supabase.from('multiplayer_matches').update({ players }).eq('id', matchId);
        }
    } catch (err) {
        console.error("Erreur lors de l'abandon :", err);
    }
};

export const setPlayerFinished = async (matchId: string, userId: string): Promise<void> => {
    try {
        const { data: match } = await supabase
            .from('multiplayer_matches')
            .select('players, status')
            .eq('id', matchId)
            .single();
        if (!match) return;

        const players = match.players as Record<string, PlayerState>;
        if (players[userId]) {
            players[userId].has_finished = true;
        }

        const allPlayersList = Object.values(players);

        const activePlayers = allPlayersList.filter((p) => !p.has_abandoned);
        const allFinished = activePlayers.every((p) => p.has_finished);

        const updateData: any = { players };
        if (allFinished && activePlayers.length > 0) {
            updateData.status = 'finished';
        }

        await supabase.from('multiplayer_matches').update(updateData).eq('id', matchId);
    } catch (err) {
        console.error('Erreur setPlayerFinished:', err);
    }
};

export const startMatch = async (matchId: string): Promise<void> => {
    try {
        const endsAt = new Date();
        endsAt.setSeconds(endsAt.getSeconds() + 25);

        await supabase
            .from('multiplayer_matches')
            .update({
                status: 'playing',
                started_at: new Date().toISOString(),

                sync_round_index: 0,
                sync_round_status: 'playing',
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
): Promise<void> => {
    try {
        const endsAt = new Date();
        endsAt.setSeconds(endsAt.getSeconds() + durationSeconds);

        await supabase
            .from('multiplayer_matches')
            .update({
                sync_round_index: newIndex,
                sync_round_status: newStatus,
                sync_round_ends_at: endsAt.toISOString(),
            })
            .eq('id', matchId);
    } catch (err) {
        console.error('Erreur updateMatchSync:', err);
    }
};

export const recordPlayerGuess = async (
    matchId: string,
    userId: string,
    newScore: number,
    roundIndex: number
): Promise<void> => {
    try {
        const { data: match } = await supabase
            .from('multiplayer_matches')
            .select('players')
            .eq('id', matchId)
            .single();
        if (!match) return;

        const players = match.players as Record<string, PlayerState>;
        if (players[userId]) {
            players[userId].score = newScore;
            players[userId].last_answered_round = roundIndex;
            await supabase.from('multiplayer_matches').update({ players }).eq('id', matchId);
        }
    } catch (err) {
        console.error('Erreur recordPlayerGuess:', err);
    }
};
