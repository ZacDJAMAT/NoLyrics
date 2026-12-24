import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import {
    abandonMatch,
    createMatch,
    finishMatch,
    forceFinishMatch,
    getRoundDriverId,
    joinMatch,
    recordPlayerGuess,
    setPlayerFinished,
    setRematchId,
    subscribeToMatch,
    updateMatchSync,
} from '@/lib/multiplayer';
import { getArtistTopTracks } from '@/utils/api';
import { MultiplayerMatch, Song } from '@/types';
import { useBlindTestAudio } from '@/hooks/useBlindTestAudio';
import { parseBlindTestSettings } from '@/lib/gameSettings';

export function useMultiplayerGame(matchId: string | undefined, user: any) {
    const navigate = useNavigate();

    const [match, setMatch] = useState<MultiplayerMatch | null>(null);
    const [showEndScreen, setShowEndScreen] = useState(false);
    const [isCreatingRematch, setIsCreatingRematch] = useState(false);
    const [isJoiningRematch, setIsJoiningRematch] = useState(false);

    const [timeLeft, setTimeLeft] = useState<number | null>(null);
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
        if (typeof navigator !== 'undefined' && 'userActivation' in navigator) {
            return (navigator as any).userActivation.hasBeenActive;
        }

        if (typeof window !== 'undefined' && performance) {
            const navEntries = performance.getEntriesByType('navigation');
            if (navEntries.length > 0) {
                return (navEntries[0] as PerformanceNavigationTiming).type !== 'reload';
            }
        }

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

    const isHost = user?.id === match?.host_id;
    const isDriver = !!user && getRoundDriverId(match) === user.id;
    const isPlayer = user && match ? !!match.players[user.id] : false;
    const isSpectator = !isPlayer;
    const effectiveLives = isSpectator ? 0 : lives;

    const settings = useMemo(() => parseBlindTestSettings(match?.settings), [match?.settings]);
    const totalRounds = Math.min(match?.playlist?.length ?? 0, settings.songCount);

    const currentRoundIndex = match?.sync_round_index || 0;
    const currentSong =
        match && match.playlist ? (match.playlist[currentRoundIndex] as Song) : null;
    const playersList = match ? Object.values(match.players) : [];
    const sortedPlayers = [...playersList].sort((a, b) => b.score - a.score);
    const topPlayer = sortedPlayers.length > 0 ? sortedPlayers[0] : null;

    const audio = useBlindTestAudio(
        currentSong,
        match?.playlist ? ((match.playlist[currentRoundIndex + 1] as Song) ?? null) : null
    );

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
                    playlist: prev.playlist ?? updatedMatch.playlist,
                    artists_selection: updatedMatch.artists_selection || prev.artists_selection,
                };
            });
        });
        return () => unsubscribe();
    }, [matchId]);

    useEffect(() => {
        if (matchId) {
            sessionStorage.setItem(`match_${matchId}_lives`, lives.toString());
            sessionStorage.setItem(`match_${matchId}_guess`, localGuessStatus);
        }
        localGuessRef.current = localGuessStatus;
    }, [lives, localGuessStatus, matchId]);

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

    const hasTriggeredTransition = useRef(-1);
    const hasTriggeredNextRound = useRef(-1);

    useEffect(() => {
        if (!isDriver || !match || match.status !== 'playing' || !match.sync_round_ends_at) return;

        const now = new Date().getTime();
        const endsAt = new Date(match.sync_round_ends_at).getTime();

        const activePlayers = Object.values(match.players).filter(
            (p) => !p.has_abandoned && !p.has_finished
        );

        const allAnswered =
            activePlayers.length > 0 &&
            activePlayers.every((p) => p.last_answered_round === currentRoundIndex);

        const fastForward = match.sync_round_status === 'playing' && allAnswered;

        const isActuallyExpired = now >= endsAt || fastForward;

        if (isActuallyExpired) {
            if (
                match.sync_round_status === 'playing' &&
                hasTriggeredTransition.current !== currentRoundIndex
            ) {
                hasTriggeredTransition.current = currentRoundIndex;
                updateMatchSync(match.id, currentRoundIndex, 'transition', 5).then((ok) => {
                    if (!ok) hasTriggeredTransition.current = -1;
                });
            } else if (
                match.sync_round_status === 'transition' &&
                hasTriggeredNextRound.current !== currentRoundIndex
            ) {
                hasTriggeredNextRound.current = currentRoundIndex;
                if (currentRoundIndex >= totalRounds - 1) {
                    finishMatch(match.id).then((ok) => {
                        if (!ok) hasTriggeredNextRound.current = -1;
                    });
                } else {
                    updateMatchSync(
                        match.id,
                        currentRoundIndex + 1,
                        'playing',
                        settings.answerTime
                    ).then((ok) => {
                        if (!ok) hasTriggeredNextRound.current = -1;
                    });
                }
            }
        }
    }, [timeLeft, isDriver, match, currentRoundIndex, totalRounds, settings.answerTime]);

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

    useEffect(() => {
        if (!match || match.sync_round_status !== 'transition') return;
        if (localGuessRef.current === 'idle') {
            setLocalGuessStatus('lost');
            if (!isSpectator && !audio.hasError) {
                setLives((prev) => {
                    const newLives = Math.max(0, prev - 1);

                    if (newLives === 0 && user) setPlayerFinished(match.id, user.id);
                    return newLives;
                });
            }
        }
    }, [match?.sync_round_status, isSpectator, match?.id, user?.id]);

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

    useEffect(() => {
        if (!match || match.status !== 'playing' || !match.started_at) return;
        const maxMs = (totalRounds * (settings.answerTime + 5) + 120) * 1000;
        const checkTimeout = () => {
            if (new Date().getTime() - new Date(match.started_at!).getTime() > maxMs)
                forceFinishMatch(match.id);
        };
        const interval = setInterval(checkTimeout, 10000);
        return () => clearInterval(interval);
    }, [match?.status, match?.started_at, match?.id, totalRounds, settings.answerTime]);

    useEffect(() => {
        if (match?.status === 'finished' && !showEndScreen) setShowEndScreen(true);
    }, [match?.status, showEndScreen]);

    useEffect(() => {
        if (!matchId || isSpectator || showEndScreen) return;
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
        };
        const handleUnload = () => {
            abandonMatch(matchId, user!.id);
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('pagehide', handleUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('pagehide', handleUnload);
        };
    }, [matchId, isSpectator, showEndScreen, user]);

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
            (selectedSong.title.toLowerCase().trim() === currentSong.title.toLowerCase().trim() &&
                selectedSong.artist.id.toString() === currentSong.artist.id.toString());

        const currentDbScore = match.players[user!.id]?.score || 0;

        if (isCorrect) {
            setLocalGuessStatus('won');
            const pointsEarned = 500 - hintsUsed * 50;

            recordPlayerGuess(match.id, user!.id, currentDbScore + pointsEarned, currentRoundIndex);
        } else {
            setLocalGuessStatus('lost');
            setLives((prev) => {
                const newLives = Math.max(0, prev - 1);
                if (newLives === 0) setPlayerFinished(match.id, user!.id);
                return newLives;
            });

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
                validTracks.sort(() => Math.random() - 0.5).slice(0, settings.songCount),
                match.artists_selection,
                'match',
                settings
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
            totalRounds,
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
