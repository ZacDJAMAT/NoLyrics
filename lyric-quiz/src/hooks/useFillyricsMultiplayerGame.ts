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
    recordPlayerGuess,
    setRematchId,
    subscribeToMatch,
    updateMatchSync,
} from '@/lib/multiplayer';
import { buildFillyricsOnlinePlaylist } from '@/lib/fillyricsOnline';
import { createSeededRng, parseFillyrics } from '@/utils/fillyricsParser';
import { normalizeWord } from '@/utils/lyricsParser';
import { MultiplayerMatch, Song, Word } from '@/types';

const PLAY_SECONDS = 60;
const TRANSITION_SECONDS = 6;

type Coords = { l: number; w: number };

const foundKey = (matchId: string, round: number) => `fillyrics_${matchId}_${round}_found`;

const loadFound = (matchId: string, round: number): [number, number][] => {
    try {
        const raw = sessionStorage.getItem(foundKey(matchId, round));
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
    } catch {
        return [];
    }
};

const saveFound = (matchId: string, round: number, l: number, w: number) => {
    try {
        const arr = loadFound(matchId, round);
        arr.push([l, w]);
        sessionStorage.setItem(foundKey(matchId, round), JSON.stringify(arr));
    } catch {
        /* ignore */
    }
};

const findNextHidden = (data: Word[][], startL: number, startW: number): Coords | null => {
    for (let l = startL; l < data.length; l++) {
        const wStart = l === startL ? startW + 1 : 0;
        for (let w = wStart; w < data[l].length; w++) {
            if (data[l][w].isHidden && !data[l][w].isFound) return { l, w };
        }
    }
    return null;
};

export function useFillyricsMultiplayerGame(matchId: string | undefined, user: any) {
    const navigate = useNavigate();

    const [match, setMatch] = useState<MultiplayerMatch | null>(null);
    const [showEndScreen, setShowEndScreen] = useState(false);
    const [isCreatingRematch, setIsCreatingRematch] = useState(false);
    const [isJoiningRematch, setIsJoiningRematch] = useState(false);
    const [timeLeft, setTimeLeft] = useState<number | null>(null);

    const [lyricsData, setLyricsData] = useState<Word[][] | null>(null);
    const [activeWordCoords, setActiveWordCoords] = useState<Coords | null>(null);
    const [currentInput, setCurrentInput] = useState('');
    const [foundWordsCountRaw, setFoundWordsCount] = useState(0);
    const [dataRound, setDataRound] = useState<number | null>(null);
    const [lastFoundWord, setLastFoundWord] = useState<string | null>(null);
    const scoreRef = useRef(0);

    const isHost = user?.id === match?.host_id;
    const isDriver = !!user && getRoundDriverId(match) === user.id;
    const isPlayer = user && match ? !!match.players[user.id] : false;
    const isSpectator = !isPlayer;

    const currentRoundIndex = match?.sync_round_index || 0;
    const currentSong =
        match && match.playlist ? (match.playlist[currentRoundIndex] as Song) : null;
    const playersList = match ? Object.values(match.players) : [];
    const sortedPlayers = [...playersList].sort((a, b) => b.score - a.score);
    const topPlayer = sortedPlayers.length > 0 ? sortedPlayers[0] : null;

    const lyricsRaw = currentSong?.cachedLyrics || null;
    const parsed = useMemo(() => {
        if (!lyricsRaw || !matchId) return null;
        const targetWordCount = Math.min(5 + Math.floor(currentRoundIndex / 2), 15);
        return parseFillyrics(
            lyricsRaw,
            targetWordCount,
            createSeededRng(`${matchId}_${currentRoundIndex}`)
        );
    }, [lyricsRaw, matchId, currentRoundIndex]);

    const totalWords = parsed?.totalWords || 0;
    const roundStatus = match?.sync_round_status;
    const isStale = dataRound !== currentRoundIndex;
    const foundWordsCount = isStale ? 0 : foundWordsCountRaw;
    const allFound = totalWords > 0 && foundWordsCount >= totalWords;

    const revealedData = useMemo(
        () =>
            parsed
                ? parsed.parsedLyrics.map((line) => line.map((w) => ({ ...w, isFound: true })))
                : null,
        [parsed]
    );

    const displayData = roundStatus === 'transition' ? revealedData : isStale ? null : lyricsData;
    const gameStatus: 'playing' | 'won' | 'lost' =
        roundStatus === 'playing' && !allFound && !isSpectator
            ? 'playing'
            : roundStatus === 'transition' || allFound
              ? 'won'
              : 'lost';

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

    const hasTriggeredTransition = useRef(-1);
    const hasTriggeredNextRound = useRef(-1);

    useEffect(() => {
        if (!isDriver || !match || match.status !== 'playing' || !match.sync_round_ends_at) return;

        const endsAt = new Date(match.sync_round_ends_at).getTime();
        const activePlayers = Object.values(match.players).filter(
            (p) => !p.has_abandoned && !p.has_finished
        );
        const allAnswered =
            activePlayers.length > 0 &&
            activePlayers.every((p) => p.last_answered_round === currentRoundIndex);
        const fastForward = match.sync_round_status === 'playing' && allAnswered;

        if (Date.now() >= endsAt || fastForward) {
            if (
                match.sync_round_status === 'playing' &&
                hasTriggeredTransition.current !== currentRoundIndex
            ) {
                hasTriggeredTransition.current = currentRoundIndex;
                updateMatchSync(match.id, currentRoundIndex, 'transition', TRANSITION_SECONDS).then(
                    (ok) => {
                        if (!ok) hasTriggeredTransition.current = -1;
                    }
                );
            } else if (
                match.sync_round_status === 'transition' &&
                hasTriggeredNextRound.current !== currentRoundIndex
            ) {
                hasTriggeredNextRound.current = currentRoundIndex;
                if (currentRoundIndex >= match.playlist.length - 1) {
                    finishMatch(match.id).then((ok) => {
                        if (!ok) hasTriggeredNextRound.current = -1;
                    });
                } else {
                    updateMatchSync(match.id, currentRoundIndex + 1, 'playing', PLAY_SECONDS).then(
                        (ok) => {
                            if (!ok) hasTriggeredNextRound.current = -1;
                        }
                    );
                }
            }
        }
    }, [timeLeft, isDriver, match, currentRoundIndex]);

    useEffect(() => {
        if (!parsed) {
            setLyricsData(null);
            setDataRound(null);
            return;
        }
        let data = parsed.parsedLyrics;
        let restored = 0;
        if (matchId) {
            const saved = loadFound(matchId, currentRoundIndex);
            if (saved.length > 0) {
                data = data.map((line) => [...line]);
                for (const [l, w] of saved) {
                    const word = data[l]?.[w];
                    if (word && word.isHidden && !word.isFound) {
                        data[l][w] = { ...word, isFound: true };
                        restored++;
                    }
                }
            }
        }
        setLyricsData(data);
        setDataRound(currentRoundIndex);
        setActiveWordCoords(findNextHidden(data, 0, -1));
        setCurrentInput('');
        setFoundWordsCount(restored);
        setLastFoundWord(null);
        scoreRef.current = (user && match?.players[user.id]?.score) || 0;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [parsed]);

    useEffect(() => {
        if (!match || match.status !== 'playing' || !match.started_at) return;
        const checkTimeout = () => {
            if (Date.now() - new Date(match.started_at!).getTime() > 15 * 60 * 1000)
                forceFinishMatch(match.id);
        };
        const interval = setInterval(checkTimeout, 10000);
        return () => clearInterval(interval);
    }, [match?.status, match?.started_at, match?.id]);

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
        window.addEventListener('unload', handleUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('unload', handleUnload);
        };
    }, [matchId, isSpectator, showEndScreen, user]);

    const handleInputChange = useCallback(
        (text: string) => {
            if (
                gameStatus !== 'playing' ||
                isStale ||
                !activeWordCoords ||
                !lyricsData ||
                !match ||
                !user
            )
                return;

            const normalizedInput = normalizeWord(text);
            if (!normalizedInput) {
                setCurrentInput(text);
                return;
            }

            const target = lyricsData[activeWordCoords.l][activeWordCoords.w];
            if (target.normalized !== normalizedInput) {
                setCurrentInput(text);
                return;
            }

            scoreRef.current += target.original.length * 10;
            const newFound = foundWordsCount + 1;
            saveFound(match.id, currentRoundIndex, activeWordCoords.l, activeWordCoords.w);
            setFoundWordsCount(newFound);
            setCurrentInput('');
            setLastFoundWord(target.normalized);

            const newData = [...lyricsData];
            newData[activeWordCoords.l] = [...newData[activeWordCoords.l]];
            newData[activeWordCoords.l][activeWordCoords.w] = { ...target, isFound: true };
            setLyricsData(newData);

            if (newFound >= totalWords) {
                setActiveWordCoords(null);
                recordPlayerGuess(match.id, user.id, scoreRef.current, currentRoundIndex);
            } else {
                setActiveWordCoords(
                    findNextHidden(newData, activeWordCoords.l, activeWordCoords.w)
                );
                patchPlayer(match.id, user.id, { score: scoreRef.current });
            }
        },
        [
            gameStatus,
            isStale,
            activeWordCoords,
            lyricsData,
            match,
            user,
            foundWordsCount,
            totalWords,
            currentRoundIndex,
        ]
    );

    const cycleNextWord = useCallback(() => {
        if (gameStatus !== 'playing' || !activeWordCoords || !lyricsData) return;
        const next =
            findNextHidden(lyricsData, activeWordCoords.l, activeWordCoords.w) ||
            findNextHidden(lyricsData, 0, -1);
        if (next) {
            setActiveWordCoords(next);
            setCurrentInput('');
        }
    }, [gameStatus, activeWordCoords, lyricsData]);

    const handleWordClick = useCallback(
        (l: number, w: number) => {
            if (gameStatus !== 'playing') return;
            setActiveWordCoords({ l, w });
            setCurrentInput('');
        },
        [gameStatus]
    );

    const handleQuitMatch = async () => {
        if (
            window.confirm(
                'Veux-tu vraiment quitter ? Si la partie est en cours, ce sera un abandon.'
            ) &&
            match &&
            user
        ) {
            if (isPlayer && !showEndScreen) await abandonMatch(match.id, user.id);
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
            const songs = await buildFillyricsOnlinePlaylist(artistIds);
            if (songs.length === 0) return alert('Aucune parole disponible pour ces artistes.');

            const newMatchId = await createMatch(
                user.id,
                await getUsername(),
                songs,
                match.artists_selection,
                'fill'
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
            showEndScreen,
            isCreatingRematch,
            isJoiningRematch,
            lyricsData: displayData,
            activeWordCoords,
            currentInput,
            lastFoundWord,
            gameStatus,
            foundWordsCount,
            totalWords,
        },
        derived: {
            isHost,
            isPlayer,
            isSpectator,
            currentRoundIndex,
            currentSong,
            sortedPlayers,
            topPlayer,
        },
        actions: {
            handleInputChange,
            cycleNextWord,
            handleWordClick,
            handleQuitMatch,
            handleCreateRematch,
            handleJoinRematch,
        },
    };
}
