import { useCallback, useEffect, useState } from 'react';

export function useBlindTestGame(storageKey?: string) {
    const [score, setScore] = useState(0);
    const [timeLeft, setTimeLeft] = useState(25);
    const [roundStatus, setRoundStatus] = useState<'playing' | 'won' | 'lost'>('playing');

    const [hintsUsed, setHintsUsed] = useState(0);
    const [currentDurationMs, setCurrentDurationMs] = useState(1500);

    const [lives, setLives] = useState(() => {
        if (storageKey) {
            const savedLives = sessionStorage.getItem(`${storageKey}_lives`);
            if (savedLives !== null) {
                return parseInt(savedLives, 10);
            }
        }
        return 5;
    });

    useEffect(() => {
        if (storageKey) {
            sessionStorage.setItem(`${storageKey}_lives`, lives.toString());
        }
    }, [lives, storageKey]);

    useEffect(() => {
        if (roundStatus !== 'playing' || timeLeft <= 0) return;

        const timer = setTimeout(() => setTimeLeft((prev) => prev - 1), 1000);
        return () => clearTimeout(timer);
    }, [timeLeft, roundStatus]);

    useEffect(() => {
        if (timeLeft === 0 && roundStatus === 'playing') {
            setRoundStatus('lost');
            setLives((prev) => Math.max(0, prev - 1));
        }
    }, [timeLeft, roundStatus]);

    const useHint = useCallback(() => {
        if (roundStatus !== 'playing' || hintsUsed >= 5) return;

        setHintsUsed((prev) => prev + 1);

        setCurrentDurationMs((prev) => prev + 500);
    }, [roundStatus, hintsUsed]);

    const submitGuess = useCallback(
        (isCorrect: boolean) => {
            if (roundStatus !== 'playing') return;

            if (isCorrect) {
                setRoundStatus('won');

                const pointsEarned = 500 - hintsUsed * 50;
                setScore((prev) => prev + pointsEarned);
            } else {
                setRoundStatus('lost');
                setLives((prev) => Math.max(0, prev - 1));
            }
        },
        [roundStatus, hintsUsed]
    );

    const resetRound = useCallback(() => {
        if (lives > 0) {
            setRoundStatus('playing');
            setTimeLeft(25);
            setHintsUsed(0);
            setCurrentDurationMs(1500);
        }
    }, [lives]);

    return {
        lives,
        score,
        timeLeft,
        roundStatus,
        hintsUsed,
        currentDurationMs,
        useHint,
        submitGuess,
        resetRound,
        isGameOver: lives === 0,
    };
}
