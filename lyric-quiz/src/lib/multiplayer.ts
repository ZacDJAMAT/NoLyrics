import { supabase } from './supabase';
import { MultiplayerMatch, Song, PlayerState } from '../types';

/**
 * 1. Créer un salon Multi (Hôte)
 */
export const createMatch = async (
    hostId: string,
    hostUsername: string,
    playlist: Song[],
    artistsSelection: any[]
): Promise<string | null> => {
    const matchId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // On initialise le dictionnaire des joueurs avec l'Hôte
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

/**
 * 2. Rejoindre un salon (Invité/Spectateur)
 */
export const joinMatch = async (
    matchId: string,
    userId: string,
    username: string
): Promise<boolean> => {
    try {
        // A. On récupère le match actuel pour avoir la liste des joueurs
        const { data: match } = await supabase
            .from('multiplayer_matches')
            .select('players')
            .eq('id', matchId)
            .single();

        if (!match) return false;

        const players = match.players as Record<string, PlayerState>;

        // B. Si le joueur est déjà dedans, on ne fait rien
        if (players[userId]) return true;

        // C. On ajoute le nouveau joueur au dictionnaire
        players[userId] = {
            id: userId,
            username: username,
            score: 0,
            has_finished: false,
            has_abandoned: false,
            last_answered_round: -1,
        };

        // D. On met à jour la base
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

/**
 * 3. Mettre à jour le score dans le JSON
 */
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

/**
 * 4. Déclarer l'abandon d'un joueur
 */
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

/**
 * 5. Marquer un joueur comme terminé et vérifier si tout le monde a fini
 */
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

        // Vérification de la fin de partie
        const allPlayersList = Object.values(players);
        // On ne compte que les joueurs qui n'ont pas abandonné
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

/**
 * 6. Lancer la partie (Hôte uniquement)
 */
export const startMatch = async (matchId: string): Promise<void> => {
    try {
        // On calcule l'heure exacte de fin (Maintenant + 25 secondes)
        const endsAt = new Date();
        endsAt.setSeconds(endsAt.getSeconds() + 25);

        await supabase
            .from('multiplayer_matches')
            .update({
                status: 'playing',
                started_at: new Date().toISOString(),
                // 👉 On initialise l'horloge maître
                sync_round_index: 0,
                sync_round_status: 'playing',
                sync_round_ends_at: endsAt.toISOString(),
            })
            .eq('id', matchId);
    } catch (err) {
        console.error('Erreur startMatch:', err);
    }
};

/**
 * 7. Enregistrer l'ID de la revanche
 */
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

/**
 * ⚡ 8. LA MAGIE DU TEMPS RÉEL
 */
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

/**
 * 9. Forcer la fin d'une partie (Timeout)
 * Appelé si la partie dure depuis trop longtemps pour éviter de bloquer les autres joueurs.
 */
export const forceFinishMatch = async (matchId: string): Promise<void> => {
    try {
        await supabase
            .from('multiplayer_matches')
            .update({ status: 'finished' })
            .eq('id', matchId)
            .eq('status', 'playing'); // Sécurité : on ne met à jour que si c'était en cours
    } catch (err) {
        console.error('Erreur forceFinishMatch:', err);
    }
};

/**
 * 10. Mettre à jour l'horloge maître (Hôte uniquement)
 * Permet de faire passer tout le monde à la transition, ou à la musique suivante.
 */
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

/**
 * 11. Enregistrer la réponse d'un joueur (Vrai ou Faux)
 * Met à jour le score et indique au serveur que ce joueur a validé son round.
 */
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
            players[userId].last_answered_round = roundIndex; // 👈 Le joueur lève la main !
            await supabase.from('multiplayer_matches').update({ players }).eq('id', matchId);
        }
    } catch (err) {
        console.error('Erreur recordPlayerGuess:', err);
    }
};
