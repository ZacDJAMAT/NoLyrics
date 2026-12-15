import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchLyrics } from '@/utils/api';
import { createSeededRng, parseFillyrics } from '@/utils/fillyricsParser';
import { normalizeWord } from '@/utils/lyricsParser';
import { GameStatus, Song, Word } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { saveFillyricsResult, trackUserEvent } from '@/lib/history';

export const useFillyricsGame = (
    sessionId: string,
    song: Song,
    roundIndex: number,
    currentContractTime: number,
    onError: (message: string) => void,
    seed?: string,
    difficulty?: { targetWordCount: number; thresholdPercent: number }
) => {
    const [frozenDifficulty] = useState(difficulty);
    const [lyricsData, setLyricsData] = useState<Word[][] | null>(null);
    const [totalWords, setTotalWords] = useState<number>(0);
    const [isFetchingLyrics, setIsFetchingLyrics] = useState<boolean>(true);

    const [currentInput, setCurrentInput] = useState<string>('');
    const [foundWordsCount, setFoundWordsCount] = useState<number>(0);
    const [basePoints, setBasePoints] = useState<number>(0);

    const [activeWordCoords, setActiveWordCoords] = useState<{ l: number; w: number } | null>(null);

    const [timeLeft, setTimeLeft] = useState<number>(0);
    const [totalTime, setTotalTime] = useState<number>(0);
    const [gameStatus, setGameStatus] = useState<GameStatus>('idle');
    const [lastFoundWord, setLastFoundWord] = useState<string | null>(null);
    const securedTimeRef = useRef<number | null>(null);

    const sessionStartTimeRef = useRef<number>(Date.now());
    const hasCommittedRef = useRef<boolean>(false);

    const { user } = useAuth();
    const [hasSaved, setHasSaved] = useState<boolean>(false);
    const [isTimerDisabled, setIsTimerDisabled] = useState<boolean>(false);

    const targetWordCount = useMemo(
        () => frozenDifficulty?.targetWordCount ?? Math.min(5 + Math.floor(roundIndex / 2), 15),
        [frozenDifficulty, roundIndex]
    );
    const thresholdPercent = useMemo(
        () => frozenDifficulty?.thresholdPercent ?? Math.min(20 + roundIndex * 10, 80),
        [frozenDifficulty, roundIndex]
    );

    const findNextTarget = useCallback((data: Word[][], startL: number, startW: number) => {
        for (let l = startL; l < data.length; l++) {
            const wStart = l === startL ? startW + 1 : 0;
            for (let w = wStart; w < data[l].length; w++) {
                if (data[l][w].isHidden && !data[l][w].isFound) {
                    setActiveWordCoords({ l, w });
                    return;
                }
            }
        }
        setActiveWordCoords(null);
    }, []);

    useEffect(() => {
        let ignore = false;
        const initGame = async () => {
            setIsFetchingLyrics(true);
            setGameStatus('idle');

            try {
                const rawLyrics =
                    song.cachedLyrics || (await fetchLyrics(song.artist.name, song.title));
                if (ignore) return;
                if (!rawLyrics) {
                    onError('Paroles introuvables.');
                    return;
                }

                const { parsedLyrics, totalWords: actualWords } = parseFillyrics(
                    rawLyrics,
                    targetWordCount,
                    seed ? createSeededRng(seed) : undefined
                );
                if (ignore) return;
                if (actualWords === 0) {
                    onError('Aucun mot à masquer.');
                    return;
                }

                setLyricsData(parsedLyrics);
                setTotalWords(actualWords);

                findNextTarget(parsedLyrics, 0, -1);

                setTimeLeft(currentContractTime);
                setTotalTime(30);
                securedTimeRef.current = null;
                setFoundWordsCount(0);
                setBasePoints(0);
                setCurrentInput('');

                sessionStartTimeRef.current = Date.now();
                hasCommittedRef.current = false;

                setGameStatus('playing');
                setHasSaved(false);
            } catch (error) {
                if (!ignore) onError('Erreur paroles.');
            } finally {
                if (!ignore) setIsFetchingLyrics(false);
            }
        };

        if (song) initGame();
        return () => {
            ignore = true;
        };
    }, [song, onError, targetWordCount, findNextTarget, seed]);

    useEffect(() => {
        let timer: ReturnType<typeof setInterval>;

        const isColdStartHelp = roundIndex === 0;
        const tickRate = isColdStartHelp ? 1250 : 1000;

        if (gameStatus === 'playing' && timeLeft > 0 && !isTimerDisabled) {
            timer = setInterval(() => setTimeLeft((prev) => prev - 1), tickRate);
        }
        return () => clearInterval(timer);
    }, [gameStatus, timeLeft, isTimerDisabled, roundIndex]);

    const formattedTime = useMemo(() => {
        if (isTimerDisabled || timeLeft === -1) return '∞';
        const m = Math.floor(timeLeft / 60)
            .toString()
            .padStart(2, '0');
        const s = (timeLeft % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    }, [timeLeft, isTimerDisabled]);

    const scorePercentage = useMemo(() => {
        return totalWords > 0 ? Math.round((foundWordsCount / totalWords) * 100) : 0;
    }, [foundWordsCount, totalWords]);

    const isContractSecured = scorePercentage >= thresholdPercent;

    useEffect(() => {
        if (isContractSecured && securedTimeRef.current === null) {
            securedTimeRef.current = timeLeft;
        }
    }, [isContractSecured, timeLeft]);

    const savedContractTime = securedTimeRef.current !== null ? securedTimeRef.current : timeLeft;

    const speedBonusMultiplier = useMemo(() => {
        if (totalTime === 0 || isTimerDisabled) return 0;
        return Math.max(0, timeLeft / totalTime);
    }, [timeLeft, totalTime, isTimerDisabled]);

    const scorePoints = useMemo(() => {
        return Math.round(basePoints * (1 + speedBonusMultiplier));
    }, [basePoints, speedBonusMultiplier]);

    useEffect(() => {
        if (timeLeft === 0 && gameStatus === 'playing' && !isTimerDisabled) {
            setGameStatus(scorePercentage >= thresholdPercent ? 'won' : 'lost');
        }
    }, [timeLeft, gameStatus, scorePercentage, isTimerDisabled, thresholdPercent]);

    const handleInputChange = useCallback(
        (text: string) => {
            if (gameStatus !== 'playing' || !activeWordCoords || !lyricsData) return;

            const normalizedInput = normalizeWord(text);
            if (!normalizedInput) {
                setCurrentInput(text);
                return;
            }

            const targetWord = lyricsData[activeWordCoords.l][activeWordCoords.w];

            if (targetWord.normalized === normalizedInput) {
                if (!hasCommittedRef.current) {
                    trackUserEvent(
                        user,
                        song.id.toString(),
                        song.artist.name,
                        'commit',
                        Date.now() - sessionStartTimeRef.current
                    );
                    hasCommittedRef.current = true;
                }
                const wordPoints = targetWord.original.length * 10;
                setBasePoints((prev) => prev + wordPoints);

                const newFoundCount = foundWordsCount + 1;
                setFoundWordsCount(newFoundCount);
                setCurrentInput('');
                setLastFoundWord(targetWord.normalized);

                const newLyricsData = [...lyricsData];
                newLyricsData[activeWordCoords.l] = [...newLyricsData[activeWordCoords.l]];
                newLyricsData[activeWordCoords.l][activeWordCoords.w] = {
                    ...targetWord,
                    isFound: true,
                };
                setLyricsData(newLyricsData);

                if (newFoundCount === totalWords) {
                    setGameStatus('won');
                    setActiveWordCoords(null);
                } else {
                    findNextTarget(newLyricsData, activeWordCoords.l, activeWordCoords.w);
                }
            } else {
                setCurrentInput(text);
            }
        },
        [gameStatus, activeWordCoords, lyricsData, foundWordsCount, totalWords, findNextTarget]
    );

    useEffect(() => {
        if ((gameStatus === 'won' || gameStatus === 'lost') && !hasSaved) {
            saveFillyricsResult(
                user,
                song,
                scorePoints,
                thresholdPercent,
                targetWordCount,
                gameStatus,
                sessionId,
                roundIndex,
                speedBonusMultiplier
            );

            trackUserEvent(
                user,
                song.id.toString(),
                song.artist.name,
                gameStatus,
                Date.now() - sessionStartTimeRef.current
            );
            setHasSaved(true);
        }
    }, [
        gameStatus,
        hasSaved,
        user,
        song,
        scorePoints,
        thresholdPercent,
        targetWordCount,
        sessionId,
        roundIndex,
        speedBonusMultiplier,
    ]);

    const disableTimer = useCallback(() => {
        setIsTimerDisabled(true);
        setTimeLeft(-1);
    }, []);

    const skipRound = useCallback(() => {
        if (gameStatus === 'playing' && !isTimerDisabled) {
            trackUserEvent(
                user,
                song.id.toString(),
                song.artist.name,
                'skip',
                Date.now() - sessionStartTimeRef.current
            );
            setTimeLeft(0);
        }
    }, [gameStatus, isTimerDisabled, user, song.id, song.artist.name]);

    const cycleNextWord = useCallback(() => {
        if (gameStatus !== 'playing' || !activeWordCoords || !lyricsData) return;

        let found = false;

        for (let l = activeWordCoords.l; l < lyricsData.length; l++) {
            const wStart = l === activeWordCoords.l ? activeWordCoords.w + 1 : 0;
            for (let w = wStart; w < lyricsData[l].length; w++) {
                if (lyricsData[l][w].isHidden && !lyricsData[l][w].isFound) {
                    setActiveWordCoords({ l, w });
                    setCurrentInput('');
                    found = true;
                    return;
                }
            }
        }

        if (!found) {
            for (let l = 0; l <= activeWordCoords.l; l++) {
                for (let w = 0; w < lyricsData[l].length; w++) {
                    if (lyricsData[l][w].isHidden && !lyricsData[l][w].isFound) {
                        setActiveWordCoords({ l, w });
                        setCurrentInput('');
                        return;
                    }
                }
            }
        }
    }, [gameStatus, activeWordCoords, lyricsData]);

    return {
        lyricsData,
        totalWords,
        isFetchingLyrics,
        currentInput,
        foundWordsCount,
        timeLeft,
        gameStatus,
        scorePercentage,
        formattedTime,
        handleInputChange,
        setGameStatus,
        scorePoints,
        lastFoundWord,
        isTimerDisabled,
        disableTimer,
        skipRound,
        thresholdPercent,
        targetWordCount,
        isContractSecured,
        speedBonusMultiplier,
        activeWordCoords,
        setActiveWordCoords,
        setCurrentInput,
        cycleNextWord,
        currentContractTime,
        savedContractTime,
    };
};
