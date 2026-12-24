import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Song } from '@/types';
import { useFreshPreview } from '@/hooks/useFreshPreview';
import { applyVolume, useVolumeStore } from '@/stores/volume';

export const useBlindTestAudio = (song: Song | null, nextSong?: Song | null) => {
    const { url, isLoading, refresh, version } = useFreshPreview(song, nextSong);
    const songKey = song ? String(song.id) : null;
    const retriedForRef = useRef<string | null>(null);
    const refreshRef = useRef(refresh);
    refreshRef.current = refresh;
    const volume = useVolumeStore((s) => s.volume);
    const muted = useVolumeStore((s) => s.muted);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        setIsReady(false);
        setHasError(false);
        setIsPlaying(false);

        if (!url) {
            setHasError(!isLoading);
            return;
        }

        const audio = new Audio();
        applyVolume(audio);
        audio.preload = 'auto';

        const handleReady = () => {
            setIsReady(true);
            setHasError(false);
        };

        const handleError = () => {
            console.warn('⚠️ Lien audio mort ou bloqué :', url);
            setIsReady(false);
            if (retriedForRef.current === songKey) {
                setHasError(true);
                return;
            }
            retriedForRef.current = songKey;
            refreshRef.current();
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
    }, [url, isLoading, version]);

    useLayoutEffect(() => {
        applyVolume(audioRef.current);
    }, [volume, muted, url]);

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
