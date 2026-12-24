import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import {
    abandonMatch,
    createMatch,
    finishMatch,
    forceFinishMatch,
    getRoundDriverId,
    joinMatch,
    patchPlayer,
    setPlayerFinished,
    setRematchId,
    subscribeToMatch,
    updateMatchSync,
} from '@/lib/multiplayer';
import { buildFillyricsOnlinePlaylist } from '@/lib/fillyricsOnline';
import { MultiplayerMatch, Song } from '@/types';
import { parseFillyricsSettings } from '@/lib/gameSettings';
import {
    applyRoundResult,
    CHOICE_TIME,
    ContractState,
    createContractState,
    getDifficulty,
    getRules,
} from '@/features/fillyrics/contracts';

const PREVIEW_SECONDS = CHOICE_TIME;
const ROUND_MARGIN_SECONDS = 15;

type LocalState = ContractState & { score: number };
type RoundStats = {
    foundWords: number;
    totalWords: number;
    speedBonus: number;
    timeLeftRound: number;
};

const stateKey = (matchId: string) => `fillyrics_${matchId}_state`;

const loadState = (matchId: string | undefined): LocalState | null => {
    if (!matchId) return null;
    try {
        const raw = sessionStorage.getItem(stateKey(matchId));
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed &&
            Array.isArray(parsed.contracts) &&
            typeof parsed.streak === 'number' &&
            typeof parsed.level === 'number'
            ? parsed
            : null;
    } catch {
        return null;
    }
};

const saveState = (matchId: string, state: LocalState) => {
    try {
        sessionStorage.setItem(stateKey(matchId), JSON.stringify(state));
    } catch {
        /* ignore */
    }
};

export function useFillyricsMultiplayerGame(matchId: string | undefined, user: any) {
    const navigate = useNavigate();

    const [match, setMatch] = useState<MultiplayerMatch | null>(null);
    const [isCreatingRematch, setIsCreatingRematch] = useState(false);
    const [isJoiningRematch, setIsJoiningRematch] = useState(false);
    const [timeLeft, setTimeLeft] = useState<number | null>(null);

    const settings = useMemo(() => parseFillyricsSettings(match?.settings), [match?.settings]);
    const { difficulty } = settings;
    const rules = getRules(difficulty);

    const [initialState] = useState(() => loadState(matchId));
    const [storedState, setStoredState] = useState<ContractState | null>(
        initialState
            ? {
                  contracts: initialState.contracts,
                  streak: initialState.streak,
                  level: initialState.level,
              }
            : null
    );
    const storedStateRef = useRef<ContractState | null>(storedState);
    const contractState = storedState ?? createContractState(difficulty);
    const contracts = contractState.contracts;
    const scoreRef = useRef(initialState?.score ?? 0);
    const [skipsUsed, setSkipsUsed] = useState(0);
    const skipsUsedRef = useRef(0);
    const skipsLeft = Math.max(0, rules.skips - skipsUsed);
    const [readyRound, setReadyRound] = useState(-1);
    const [answeredRound, setAnsweredRound] = useState(-1);

    const sessionId = useMemo(() => crypto.randomUUID(), []);

    const me = user && match ? match.players[user.id] : undefined;
    const isDriver = !!user && getRoundDriverId(match) === user.id;
    const isPlayer = !!me;
    const isSpectator = !isPlayer;
    const isEliminated = !!me?.has_finished;
    const isFinished = match?.status === 'finished';

    const currentRoundIndex = match?.sync_round_index || 0;
    const playlist = (match?.playlist || []) as Song[];
    const currentSong = playlist[currentRoundIndex] || null;
    const nextSong = playlist[currentRoundIndex + 1] || null;
    const isReady = readyRound === currentRoundIndex || me?.ready_round === currentRoundIndex;
    const hasAnswered =
        answeredRound >= currentRoundIndex || (me?.last_answered_round ?? -1) >= currentRoundIndex;

    const playersList = match ? Object.values(match.players) : [];
    const sortedPlayers = [...playersList].sort((a, b) => b.score - a.score);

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
        if (!match?.sync_round_ends_at || match.status !== 'playing') return;
        const updateTimer = () => {
            const endsAt = new Date(match.sync_round_ends_at!).getTime();
            setTimeLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
        };
        updateTimer();
        const interval = setInterval(updateTimer, 500);
        return () => clearInterval(interval);
    }, [match?.sync_round_ends_at, match?.status]);

    const lastTriggerRef = useRef('');
    const trigger = useCallback((key: string, action: () => Promise<boolean>) => {
        if (lastTriggerRef.current === key) return;
        lastTriggerRef.current = key;
        action().then((ok) => {
            if (!ok) lastTriggerRef.current = '';
        });
    }, []);

    const advanceToPreview = useCallback(
        (m: MultiplayerMatch, fromIndex: number) =>
            fromIndex >= m.playlist.length - 1
                ? finishMatch(m.id)
                : updateMatchSync(m.id, fromIndex + 1, 'transition', PREVIEW_SECONDS),
        []
    );
    const playSeconds = rules.intactTime + ROUND_MARGIN_SECONDS;

    useEffect(() => {
        if (!isDriver || !match || match.status !== 'playing' || !match.sync_round_ends_at) return;

        const i = match.sync_round_index || 0;
        const expired = Date.now() >= new Date(match.sync_round_ends_at).getTime();
        const activePlayers = Object.values(match.players).filter(
            (p) => !p.has_abandoned && !p.has_finished
        );

        if (match.sync_round_status === 'transition') {
            const allReady =
                activePlayers.length > 0 && activePlayers.every((p) => p.ready_round === i);
            if (expired || allReady)
                trigger(`transition_${i}`, () =>
                    updateMatchSync(match.id, i, 'playing', playSeconds)
                );
        } else {
            const allAnswered =
                activePlayers.length > 0 && activePlayers.every((p) => p.last_answered_round >= i);
            if (expired || allAnswered) trigger(`playing_${i}`, () => advanceToPreview(match, i));
        }
    }, [timeLeft, isDriver, match, trigger, advanceToPreview, playSeconds]);

    useEffect(() => {
        if (!match || match.status !== 'playing' || !match.started_at) return;
        const maxMs =
            ((match.playlist?.length ?? 0) * (PREVIEW_SECONDS + playSeconds) + 120) * 1000;
        const checkTimeout = () => {
            if (Date.now() - new Date(match.started_at!).getTime() > maxMs)
                forceFinishMatch(match.id);
        };
        const interval = setInterval(checkTimeout, 10000);
        return () => clearInterval(interval);
    }, [match?.status, match?.started_at, match?.id, match?.playlist?.length, playSeconds]);

    useEffect(() => {
        if (!matchId || isSpectator || isEliminated || isFinished) return;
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
    }, [matchId, isSpectator, isEliminated, isFinished, user]);

    const handleReady = useCallback(() => {
        if (!match || !user || !isPlayer || match.sync_round_status !== 'transition' || isReady)
            return;
        const i = match.sync_round_index || 0;
        setReadyRound(i);
        patchPlayer(match.id, user.id, { ready_round: i });
    }, [match, user, isPlayer, isReady]);

    const handleSkipPreview = useCallback(() => {
        if (!isDriver || !match || match.sync_round_status !== 'transition') return;
        const i = match.sync_round_index || 0;
        if (skipsUsedRef.current >= rules.skips || i >= match.playlist.length - 1) return;
        if (lastTriggerRef.current === `transition_${i}`) return;
        skipsUsedRef.current += 1;
        setSkipsUsed(skipsUsedRef.current);
        trigger(`transition_${i}`, () => advanceToPreview(match, i));
    }, [isDriver, match, trigger, advanceToPreview, rules.skips]);

    const handleRoundEnd = useCallback(
        async (won: boolean, points: number, stats: RoundStats) => {
            if (!match || !user) return;
            const i = currentRoundIndex;

            const current = storedStateRef.current ?? createContractState(difficulty);
            const { state: nextState } = applyRoundResult(
                current,
                {
                    won,
                    foundWords: stats.foundWords,
                    totalWords: stats.totalWords,
                    thresholdPercent: getDifficulty(current.level, difficulty).thresholdPercent,
                },
                difficulty
            );

            const score = Math.max(scoreRef.current, match.players[user.id]?.score ?? 0) + points;
            scoreRef.current = score;
            storedStateRef.current = nextState;
            setStoredState(nextState);
            skipsUsedRef.current = 0;
            setSkipsUsed(0);
            setAnsweredRound(i);
            saveState(match.id, { ...nextState, score });

            await patchPlayer(match.id, user.id, {
                score,
                last_answered_round: i,
                contracts: nextState.contracts,
            });
            if (nextState.contracts.length <= 0) await setPlayerFinished(match.id, user.id);
        },
        [match, user, currentRoundIndex, difficulty]
    );

    const handleRoundSkip = useCallback(() => {
        if (!match || !user) return;
        const i = currentRoundIndex;
        setAnsweredRound(i);
        patchPlayer(match.id, user.id, { last_answered_round: i });
    }, [match, user, currentRoundIndex]);

    const handleQuitMatch = async () => {
        if (
            window.confirm(
                'Veux-tu vraiment quitter ? Si la partie est en cours, ce sera un abandon.'
            ) &&
            match &&
            user
        ) {
            if (isPlayer && !isEliminated && !isFinished) await abandonMatch(match.id, user.id);
            navigate('/mode/fillyrics');
        }
    };

    const getUsername = async () => {
        let username = 'Joueur Inconnu';
        try {
            const { data } = await supabase
                .from('profiles')
                .select('username')
                .eq('id', user.id)
                .single();
            if (data?.username) username = data.username;
        } catch (e) {}
        return username;
    };

    const handleCreateRematch = async () => {
        if (!match || !user) return;
        setIsCreatingRematch(true);
        try {
            const artistIds = match.artists_selection.map((a: any) => a.data.id);
            const songs = await buildFillyricsOnlinePlaylist(artistIds, settings.songCount);
            if (songs.length === 0) return alert('Aucune parole disponible pour ces artistes.');

            const newMatchId = await createMatch(
                user.id,
                await getUsername(),
                songs,
                match.artists_selection,
                'fill',
                settings
            );
            if (newMatchId) {
                await setRematchId(match.id, newMatchId);
                navigate(`/mode/fillyrics/multi/${newMatchId}`);
            }
        } finally {
            setIsCreatingRematch(false);
        }
    };

    const handleJoinRematch = async () => {
        if (!match?.rematch_id || !user) return;
        setIsJoiningRematch(true);
        const success = await joinMatch(match.rematch_id, user.id, await getUsername());
        if (success) navigate(`/mode/fillyrics/multi/${match.rematch_id}`);
        else setIsJoiningRematch(false);
    };

    return {
        state: {
            match,
            timeLeft: timeLeft || 0,
            contracts,
            contractState,
            difficulty,
            rules,
            sessionId,
            isCreatingRematch,
            isJoiningRematch,
        },
        derived: {
            isDriver,
            isPlayer,
            isSpectator,
            isEliminated,
            isReady,
            hasAnswered,
            skipsLeft,
            canSkip: isDriver && skipsLeft > 0 && currentRoundIndex < playlist.length - 1,
            currentRoundIndex,
            currentSong,
            nextSong,
            sortedPlayers,
        },
        actions: {
            handleReady,
            handleSkipPreview,
            handleRoundEnd,
            handleRoundSkip,
            handleQuitMatch,
            handleCreateRematch,
            handleJoinRematch,
        },
    };
}
