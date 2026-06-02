import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import {
    subscribeToMatch,
    abandonMatch,
    setRematchId,
    createMatch,
    joinMatch,
    forceFinishMatch,
    updateMatchSync,
    setPlayerFinished,
    recordPlayerGuess,
} from '@/lib/multiplayer';
import { getArtistTopTracks } from '@/utils/api';
import { MultiplayerMatch, Song } from '@/types';
import { useBlindTestAudio } from '@/hooks/useBlindTestAudio';

export function useMultiplayerGame(matchId: string | undefined, user: any) {
    const navigate = useNavigate();

    // 1. ÉTATS GLOBAUX
    const [match, setMatch] = useState<MultiplayerMatch | null>(null);
    const [showEndScreen, setShowEndScreen] = useState(false);
    const [isCreatingRematch, setIsCreatingRematch] = useState(false);
    const [isJoiningRematch, setIsJoiningRematch] = useState(false);

    // 2. ÉTATS LOCAUX
    const [timeLeft, setTimeLeft] = useState<number | null>(null); // 👈 BUG CORRIGÉ : Initialisé à null
    const [hintsUsed, setHintsUsed] = useState(0);
    const [currentDurationMs, setCurrentDurationMs] = useState(1500);

    const [lives, setLives] = useState(() => {
        if (!matchId) return 5;
        const saved = sessionStorage.getItem(`match_${matchId}_lives`);
        return saved ? parseInt(saved, 10) : 5;
    });

    const [localGuessStatus, setLocalGuessStatus] = useState<'idle' | 'won' | 'lost'>(() => {
        if (!matchId) return 'idle';
        return (
            (sessionStorage.getItem(`match_${matchId}_guess`) as 'idle' | 'won' | 'lost') || 'idle'
        );
    });

    const hasAutoPlayed = useRef(false);
    const localGuessRef = useRef(localGuessStatus);

    const [hasInteracted, setHasInteracted] = useState(() => {
        // 1. API moderne (Chrome, Edge, Safari) : Sait précisément si on a déjà cliqué dans cet onglet
        if (typeof navigator !== 'undefined' && 'userActivation' in navigator) {
            return (navigator as any).userActivation.hasBeenActive;
        }

        // 2. Fallback (Firefox ou anciens) : On vérifie si la page vient de subir un F5 (Reload)
        if (typeof window !== 'undefined' && performance) {
            const navEntries = performance.getEntriesByType('navigation');
            if (navEntries.length > 0) {
                return (navEntries[0] as PerformanceNavigationTiming).type !== 'reload';
            }
        }

        // 3. Par défaut, on autorise car on vient de cliquer sur "Lancer" dans le Lobby
        return true;
    });

    useEffect(() => {
        const unlockAudio = () => setHasInteracted(true);
        window.addEventListener('click', unlockAudio, { once: true });
        window.addEventListener('touchstart', unlockAudio, { once: true });
        return () => {
            window.removeEventListener('click', unlockAudio);
            window.removeEventListener('touchstart', unlockAudio);
        };
    }, []);

    // 3. VARIABLES DÉRIVÉES
    const isHost = user?.id === match?.host_id;
    const isPlayer = user && match ? !!match.players[user.id] : false;
    const isSpectator = !isPlayer;
    const effectiveLives = isSpectator ? 0 : lives;

    const currentRoundIndex = match?.sync_round_index || 0;
    const currentSong =
        match && match.playlist ? (match.playlist[currentRoundIndex] as Song) : null;
    const playersList = match ? Object.values(match.players) : [];
    const sortedPlayers = [...playersList].sort((a, b) => b.score - a.score);
    const topPlayer = sortedPlayers.length > 0 ? sortedPlayers[0] : null;

    // 4. AUDIO
    const audio = useBlindTestAudio(currentSong?.preview || null);

    // =========================================================================
    // ⚙️ EFFETS ET LOGIQUE DE SYNCHRONISATION
    // =========================================================================

    // Fetch Initial et Realtime
    useEffect(() => {
        if (!matchId) return;
        const fetchMatch = async () => {
            const { data } = await supabase
                .from('multiplayer_matches')
                .select('*')
                .eq('id', matchId)
                .single();
            if (data) setMatch(data as MultiplayerMatch);
        };
        fetchMatch();

        const unsubscribe = subscribeToMatch(matchId, (updatedMatch) => {
            setMatch((prev) => {
                if (!prev) return updatedMatch;
                return {
                    ...prev,
                    ...updatedMatch,
                    playlist: updatedMatch.playlist || prev.playlist,
                    artists_selection: updatedMatch.artists_selection || prev.artists_selection,
                };
            });
        });
        return () => unsubscribe();
    }, [matchId]);

    // Sauvegarde anti-F5
    useEffect(() => {
        if (matchId) {
            sessionStorage.setItem(`match_${matchId}_lives`, lives.toString());
            sessionStorage.setItem(`match_${matchId}_guess`, localGuessStatus);
        }
        localGuessRef.current = localGuessStatus;
    }, [lives, localGuessStatus, matchId]);

    // Chronomètre Absolu
    useEffect(() => {
        if (!match?.sync_round_ends_at || match.status !== 'playing') return;
        const updateTimer = () => {
            const endsAt = new Date(match.sync_round_ends_at!).getTime();
            const now = new Date().getTime();
            setTimeLeft(Math.max(0, Math.ceil((endsAt - now) / 1000)));
        };
        updateTimer();
        const interval = setInterval(updateTimer, 500);
        return () => clearInterval(interval);
    }, [match?.sync_round_ends_at, match?.status]);

    // Maître du Jeu (Hôte)
    const hasTriggeredTransition = useRef(-1);
    const hasTriggeredNextRound = useRef(-1);

    useEffect(() => {
        if (!isHost || !match || match.status !== 'playing' || !match.sync_round_ends_at) return;

        const now = new Date().getTime();
        const endsAt = new Date(match.sync_round_ends_at).getTime();

        // 👉 DÉTECTION DU FAST-FORWARD (Zapper l'attente)
        // 1. On récupère uniquement les joueurs actifs (vivants et présents)
        const activePlayers = Object.values(match.players).filter(
            (p) => !p.has_abandoned && !p.has_finished
        );

        // 2. On vérifie si TOUS ces joueurs ont répondu à la piste actuelle
        const allAnswered =
            activePlayers.length > 0 &&
            activePlayers.every((p) => p.last_answered_round === currentRoundIndex);

        // 👉 LA CORRECTION EST ICI :
        const fastForward = match.sync_round_status === 'playing' && allAnswered;

        const isActuallyExpired = now >= endsAt || fastForward;

        if (isActuallyExpired) {
            if (
                match.sync_round_status === 'playing' &&
                hasTriggeredTransition.current !== currentRoundIndex
            ) {
                hasTriggeredTransition.current = currentRoundIndex;
                updateMatchSync(match.id, currentRoundIndex, 'transition', 5);
            } else if (
                match.sync_round_status === 'transition' &&
                hasTriggeredNextRound.current !== currentRoundIndex
            ) {
                hasTriggeredNextRound.current = currentRoundIndex;
                if (currentRoundIndex >= match.playlist.length - 1) {
                    supabase
                        .from('multiplayer_matches')
                        .update({ status: 'finished' })
                        .eq('id', match.id);
                } else {
                    updateMatchSync(match.id, currentRoundIndex + 1, 'playing', 25);
                }
            }
        }
    }, [timeLeft, isHost, match, currentRoundIndex]);

    // Réinitialisation au changement de round
    const prevRoundIndex = useRef(-1);
    useEffect(() => {
        if (!match) return;
        if (currentRoundIndex !== prevRoundIndex.current && match.sync_round_status === 'playing') {
            prevRoundIndex.current = currentRoundIndex;
            setLocalGuessStatus('idle');
            setHintsUsed(0);
            setCurrentDurationMs(1500);
            hasAutoPlayed.current = false;
        }
    }, [currentRoundIndex, match?.sync_round_status]);

    // Perte de vie (Temps écoulé)
    useEffect(() => {
        if (!match || match.sync_round_status !== 'transition') return;
        if (localGuessRef.current === 'idle') {
            setLocalGuessStatus('lost');
            if (!isSpectator) {
                setLives((prev) => {
                    const newLives = Math.max(0, prev - 1);
                    // 👉 NOUVEAU : Si on meurt, on prévient le serveur !
                    if (newLives === 0 && user) setPlayerFinished(match.id, user.id);
                    return newLives;
                });
            }
        }
    }, [match?.sync_round_status, isSpectator, match?.id, user?.id]);

    // Auto-play
    useEffect(() => {
        if (
            audio.isReady &&
            !audio.hasError &&
            match?.sync_round_status === 'playing' &&
            !hasAutoPlayed.current &&
            !showEndScreen &&
            hasInteracted
        ) {
            hasAutoPlayed.current = true;
            audio.playSnippet(1500);
        }
    }, [
        audio.isReady,
        audio.hasError,
        match?.sync_round_status,
        audio.playSnippet,
        showEndScreen,
        hasInteracted,
    ]);

    // Timeout (15min) & Fin
    useEffect(() => {
        if (!match || match.status !== 'playing' || !match.started_at) return;
        const checkTimeout = () => {
            if (new Date().getTime() - new Date(match.started_at!).getTime() > 15 * 60 * 1000)
                forceFinishMatch(match.id);
        };
        const interval = setInterval(checkTimeout, 10000);
        return () => clearInterval(interval);
    }, [match?.status, match?.started_at, match?.id]);

    useEffect(() => {
        if (match?.status === 'finished' && !showEndScreen) setShowEndScreen(true);
    }, [match?.status, showEndScreen]);

    // Protection F5/Quitter
    useEffect(() => {
        if (!matchId || isSpectator || showEndScreen) return;
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
        };
        const handleUnload = () => {
            abandonMatch(matchId, user!.id);
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('unload', handleUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('unload', handleUnload);
        };
    }, [matchId, isSpectator, showEndScreen, user]);

    // =========================================================================
    // 🎮 ACTIONS UTILISATEUR
    // =========================================================================

    const handleHintClick = () => {
        if (hintsUsed >= 5 || localGuessStatus !== 'idle' || effectiveLives === 0) return;
        setHintsUsed((prev) => prev + 1);
        const newDuration = currentDurationMs + 500;
        setCurrentDurationMs(newDuration);
        audio.playSnippet(newDuration);
    };

    const handleGuess = (selectedSong: Song) => {
        if (
            !currentSong ||
            match?.sync_round_status !== 'playing' ||
            localGuessStatus !== 'idle' ||
            effectiveLives === 0 ||
            isSpectator
        )
            return;
        const isCorrect =
            selectedSong.id.toString() === currentSong.id.toString() ||
            selectedSong.title.toLowerCase().trim() === currentSong.title.toLowerCase().trim();

        const currentDbScore = match.players[user!.id]?.score || 0;

        if (isCorrect) {
            setLocalGuessStatus('won');
            const pointsEarned = 500 - hintsUsed * 50;
            // 👉 NOUVEAU : On enregistre le succès et on prévient qu'on a fini
            recordPlayerGuess(match.id, user!.id, currentDbScore + pointsEarned, currentRoundIndex);
        } else {
            setLocalGuessStatus('lost');
            setLives((prev) => {
                const newLives = Math.max(0, prev - 1);
                if (newLives === 0) setPlayerFinished(match.id, user!.id);
                return newLives;
            });
            // 👉 NOUVEAU : On prévient le serveur même si on s'est trompé !
            recordPlayerGuess(match.id, user!.id, currentDbScore, currentRoundIndex);
        }
    };

    const handleQuitMatch = async () => {
        if (
            window.confirm(
                'Veux-tu vraiment quitter ? Si la partie est en cours, ce sera un abandon.'
            ) &&
            match &&
            user
        ) {
            if (isPlayer && !showEndScreen) await abandonMatch(match.id, user.id);
            navigate('/mode/blindtest');
        }
    };

    const handleCreateRematch = async () => {
        if (!match || !user) return;
        setIsCreatingRematch(true);
        try {
            const artistIds = match.artists_selection.map((a: any) => a.data.id);
            const tracksArrays = await Promise.all(
                artistIds.map((id) => getArtistTopTracks(id, 50))
            );
            const validTracks = tracksArrays
                .flat()
                .filter((track) => track.preview && track.preview.trim() !== '');
            if (validTracks.length === 0) return alert('Erreur de régénération Deezer.');

            let hostUsername = 'Joueur Inconnu';
            try {
                const { data } = await supabase
                    .from('profiles')
                    .select('username')
                    .eq('id', user.id)
                    .single();
                if (data?.username) hostUsername = data.username;
            } catch (e) {}

            const newMatchId = await createMatch(
                user.id,
                hostUsername,
                validTracks.sort(() => Math.random() - 0.5),
                match.artists_selection
            );
            if (newMatchId) {
                await setRematchId(match.id, newMatchId);
                navigate(`/mode/blindtest/multi/${newMatchId}`);
            }
        } finally {
            setIsCreatingRematch(false);
        }
    };

    const handleJoinRematch = async () => {
        if (!match?.rematch_id || !user) return;
        setIsJoiningRematch(true);
        let guestUsername = 'Joueur Inconnu';
        try {
            const { data } = await supabase
                .from('profiles')
                .select('username')
                .eq('id', user.id)
                .single();
            if (data?.username) guestUsername = data.username;
        } catch (e) {}
        const success = await joinMatch(match.rematch_id, user.id, guestUsername);
        if (success) navigate(`/mode/blindtest/multi/${match.rematch_id}`);
        else setIsJoiningRematch(false);
    };

    // On retourne un objet structuré proprement
    return {
        state: {
            match,
            timeLeft: timeLeft || 0,
            lives,
            localGuessStatus,
            hintsUsed,
            currentDurationMs,
            showEndScreen,
            isCreatingRematch,
            isJoiningRematch,
        },
        derived: {
            isHost,
            isPlayer,
            isSpectator,
            effectiveLives,
            currentRoundIndex,
            currentSong,
            sortedPlayers,
            topPlayer,
        },
        audio,
        actions: {
            handleHintClick,
            handleGuess,
            handleQuitMatch,
            handleCreateRematch,
            handleJoinRematch,
        },
    };
}
