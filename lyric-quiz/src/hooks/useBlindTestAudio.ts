import { useCallback, useEffect, useRef, useState } from 'react';

export const useBlindTestAudio = (url: string | null) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        setIsReady(false);
        setHasError(false);
        setIsPlaying(false);

        if (!url) {
            setHasError(true);
            return;
        }

        const audio = new Audio();
        audio.preload = 'auto';

        const handleReady = () => {
            setIsReady(true);
            setHasError(false);
        };

        const handleError = () => {
            console.warn('⚠️ Lien audio mort ou bloqué :', url);
            setHasError(true);
            setIsReady(false);
        };

        audio.addEventListener('canplay', handleReady);
        audio.addEventListener('canplaythrough', handleReady);
        audio.addEventListener('loadeddata', handleReady);
        audio.addEventListener('error', handleError);

        audio.src = url;
        audio.load();

        audioRef.current = audio;

        return () => {
            audio.removeEventListener('canplay', handleReady);
            audio.removeEventListener('canplaythrough', handleReady);
            audio.removeEventListener('loadeddata', handleReady);
            audio.removeEventListener('error', handleError);
            audio.pause();
            audio.removeAttribute('src');
            audioRef.current = null;
        };
    }, [url]);

    const playSnippet = useCallback(
        (customDurationMs: number = 1500) => {
            if (!audioRef.current || !isReady || isPlaying || hasError) return;

            const audio = audioRef.current;
            setIsPlaying(true);

            try {
                if (audio.currentTime > 0) audio.currentTime = 0;
            } catch (e) {}

            audio
                .play()
                .then(() => {
                    setTimeout(() => {
                        audio.pause();
                        setIsPlaying(false);
                    }, customDurationMs);
                })
                .catch((err) => {
                    console.error('❌ Erreur de lecture :', err);
                    setIsPlaying(false);
                    setHasError(true);
                });
        },
        [isReady, isPlaying, hasError]
    );

    return { isReady, isPlaying, playSnippet, hasError };
};
