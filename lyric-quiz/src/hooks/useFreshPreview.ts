import { useCallback, useEffect, useRef, useState } from 'react';
import { Song } from '@/types';
import { getFreshPreview } from '@/lib/preview';

export const useFreshPreview = (song: Song | null, nextSong?: Song | null) => {
    const songId = song?.id !== undefined ? String(song.id) : null;
    const nextId = nextSong?.id !== undefined ? String(nextSong.id) : null;

    const songRef = useRef<Song | null>(song);
    songRef.current = song;
    const nextRef = useRef<Song | null>(nextSong ?? null);
    nextRef.current = nextSong ?? null;

    const [state, setState] = useState<{
        id: string | null;
        url: string | null;
        version: number;
    }>({ id: null, url: null, version: 0 });
    const refreshedFor = useRef<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const current = songRef.current;
        if (!current || songId === null) return;
        getFreshPreview(current).then((url) => {
            if (!cancelled) setState((prev) => ({ id: songId, url, version: prev.version }));
        });
        return () => {
            cancelled = true;
        };
    }, [songId]);

    useEffect(() => {
        const next = nextRef.current;
        if (next && nextId !== null) void getFreshPreview(next);
    }, [nextId]);

    const refresh = useCallback(() => {
        const current = songRef.current;
        if (!current) return;
        const id = String(current.id);
        if (refreshedFor.current === id) return;
        refreshedFor.current = id;
        getFreshPreview(current, true).then((url) => {
            if (songRef.current && String(songRef.current.id) === id)
                setState((prev) => ({ id, url, version: prev.version + 1 }));
        });
    }, []);

    const matches = songId !== null && state.id === songId;
    return {
        url: matches ? state.url : null,
        version: state.version,
        isLoading: songId !== null && !matches,
        refresh,
    };
};
