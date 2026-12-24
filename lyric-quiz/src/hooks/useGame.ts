import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchLyrics } from '../utils/api.ts';
import { normalizeWord, parseLyrics } from '../utils/lyricsParser.ts';
import { GameStatus, Song, Word } from '../types.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { saveGameResult } from '../lib/history.ts';
import { AllyricsChrono } from '../lib/gameSettings.ts';

const FAST_CHRONO_FACTOR = 0.65;

const computeTime = (song: Song, totalWords: number, chrono: AllyricsChrono): number => {
    const audioDuration = song.duration || 180;
    const baseTime = audioDuration + totalWords * 1.65;
    const MAX_TIME = 3600;
    const calculatedTime = Math.floor(MAX_TIME * (1 - Math.exp(-baseTime / MAX_TIME)));
    if (chrono === 'none') return -1;
    return chrono === 'fast' ? Math.floor(calculatedTime * FAST_CHRONO_FACTOR) : calculatedTime;
};

export const useGame = (
    song: Song,
    onError: (message: string) => void,
    chrono: AllyricsChrono = 'normal'
) => {
    const [lyricsData, setLyricsData] = useState<Word[][] | null>(null);
    const [totalWords, setTotalWords] = useState<number>(0);
    const [isFetchingLyrics, setIsFetchingLyrics] = useState<boolean>(true);

    const [currentInput, setCurrentInput] = useState<string>('');
    const [foundWordsCount, setFoundWordsCount] = useState<number>(0);

    const [timeLeft, setTimeLeft] = useState<number>(0);
    const [gameStatus, setGameStatus] = useState<GameStatus>('idle');
    const [lastFoundWord, setLastFoundWord] = useState<string | null>(null);

    const { user } = useAuth();
    const [hasSaved, setHasSaved] = useState<boolean>(false);
    const [hasUsedHint, setHasUsedHint] = useState<boolean>(false);
    const [isTimerDisabled, setIsTimerDisabled] = useState<boolean>(chrono === 'none');

    useEffect(() => {
        const initGame = async () => {
            setIsFetchingLyrics(true);
            setGameStatus('idle');

            try {
                const rawLyrics = await fetchLyrics(song.artist.name, song.title);

                if (!rawLyrics) {
                    onError('Les paroles de cette musique ne sont pas encore disponibles !');
                    return;
                }

                const { parsedLyrics, totalWords } = parseLyrics(rawLyrics);

                setLyricsData(parsedLyrics);
                setTotalWords(totalWords);

                setIsTimerDisabled(chrono === 'none');
                setTimeLeft(computeTime(song, totalWords, chrono));
                setFoundWordsCount(0);
                setCurrentInput('');
                setGameStatus('ready');
            } catch (error) {
                onError('Erreur lors de la récupération des paroles.');
            } finally {
                setIsFetchingLyrics(false);
            }
        };

        initGame();
    }, [song, onError, chrono]);

    useEffect(() => {
        let timer: ReturnType<typeof setInterval>;

        if (gameStatus === 'playing' && timeLeft > 0 && !isTimerDisabled) {
            timer = setInterval(() => {
                setTimeLeft((prev) => prev - 1);
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [gameStatus, timeLeft, isTimerDisabled]);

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

    const getMissingWords = useCallback(() => {
        if (!lyricsData) return [];
        const missing = new Set<string>();
        lyricsData.forEach((line) => {
            line.forEach((word) => {
                if (!word.isFound) {
                    missing.add(word.normalized);
                }
            });
        });
        return Array.from(missing);
    }, [lyricsData]);

    const applyHint = useCallback(() => {
        if (!lyricsData || hasUsedHint || gameStatus !== 'playing') return;

        setHasUsedHint(true);

        const unfoundIndices: { l: number; w: number }[] = [];
        lyricsData.forEach((line, lIndex) => {
            line.forEach((word, wIndex) => {
                if (!word.isFound) {
                    unfoundIndices.push({ l: lIndex, w: wIndex });
                }
            });
        });

        const shuffled = [...unfoundIndices].sort(() => 0.5 - Math.random());
        const wordsToHintCount = Math.floor(shuffled.length * 0.75);
        const indicesToHint = shuffled.slice(0, wordsToHintCount);

        setLyricsData((prevData) => {
            if (!prevData) return prevData;
            const newData = prevData.map((line) => line.map((w) => ({ ...w })));
            indicesToHint.forEach(({ l, w }) => {
                newData[l][w].isHinted = true;
            });
            return newData;
        });
    }, [lyricsData, hasUsedHint, gameStatus]);

    useEffect(() => {
        if (timeLeft === 0 && gameStatus === 'playing' && !isTimerDisabled) {
            setGameStatus(scorePercentage >= 100 ? 'won' : 'lost');
        }
    }, [timeLeft, gameStatus, scorePercentage, isTimerDisabled]);

    const startGame = useCallback(() => {
        setGameStatus('playing');
    }, []);

    const handleInputChange = useCallback(
        (text: string) => {
            if (gameStatus === 'ready') {
                startGame();
            } else if (gameStatus !== 'playing') {
                return;
            }

            const normalizedInput = normalizeWord(text);

            if (!normalizedInput) {
                setCurrentInput(text);
                return;
            }

            let isMatch = false;
            let newWordsFoundCount = 0;

            if (lyricsData) {
                const newLyricsData = lyricsData.map((line) => {
                    return line.map((word) => {
                        if (!word.isFound && word.normalized === normalizedInput) {
                            isMatch = true;
                            newWordsFoundCount++;
                            return { ...word, isFound: true };
                        }
                        return word;
                    });
                });

                if (isMatch) {
                    setLyricsData(newLyricsData);
                    const updatedFoundCount = foundWordsCount + newWordsFoundCount;
                    setFoundWordsCount(updatedFoundCount);
                    setCurrentInput('');
                    setLastFoundWord(normalizedInput);

                    if (updatedFoundCount === totalWords) {
                        setGameStatus('won');
                    }
                } else {
                    setCurrentInput(text);
                }
            }
        },
        [gameStatus, lyricsData, foundWordsCount, totalWords, startGame]
    );

    useEffect(() => {
        if ((gameStatus === 'won' || gameStatus === 'lost') && !hasSaved) {
            const missingWords = foundWordsCount === totalWords ? [] : getMissingWords();

            saveGameResult(
                user,
                song,
                scorePercentage,
                gameStatus,
                timeLeft,
                hasUsedHint,
                missingWords
            );
            setHasSaved(true);
        }
    }, [
        gameStatus,
        hasSaved,
        user,
        song,
        scorePercentage,
        timeLeft,
        hasUsedHint,
        getMissingWords,
        foundWordsCount,
        totalWords,
    ]);

    const restartGame = useCallback(() => {
        if (!lyricsData) return;

        const resetLyrics = lyricsData.map((line) =>
            line.map((word) => ({ ...word, isFound: false, isHinted: false }))
        );

        setLyricsData(resetLyrics);
        setFoundWordsCount(0);
        setCurrentInput('');
        setLastFoundWord(null);
        setHasSaved(false);
        setHasUsedHint(false);
        setIsTimerDisabled(chrono === 'none');

        setTimeLeft(computeTime(song, totalWords, chrono));

        setGameStatus('ready');
    }, [lyricsData, song, totalWords, chrono]);

    const disableTimer = useCallback(() => {
        setIsTimerDisabled(true);
        setTimeLeft(-1);
    }, []);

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
        startGame,
        lastFoundWord,
        restartGame,
        hasUsedHint,
        applyHint,
        getMissingWords,
        isTimerDisabled,
        setIsTimerDisabled,
        disableTimer,
    };
};
