import { Song } from '@/types';

const MIN_REMAINING_MS = 60_000;

const cache = new Map<string, string>();

export const getPreviewExpiry = (url: string): number | null => {
    const match = url.match(/exp=(\d+)/);
    if (!match) return null;
    const exp = parseInt(match[1], 10);
    return Number.isFinite(exp) ? exp : null;
};

const isFresh = (url: string): boolean => {
    const exp = getPreviewExpiry(url);
    if (exp === null) return true;
    return exp * 1000 - Date.now() > MIN_REMAINING_MS;
};

export const getFreshPreview = async (song: Song, force = false): Promise<string | null> => {
    try {
        const original = song.preview || null;
        const key = String(song.id);

        if (!force) {
            const cached = cache.get(key);
            if (cached && isFresh(cached)) return cached;
            if (original && isFresh(original)) return original;
        }

        const response = await fetch(`/api/deezer/track/${song.id}`);
        if (!response.ok) return original;
        const track = await response.json();
        const fresh: string | undefined = track?.preview;
        if (!fresh) return original;
        cache.set(key, fresh);
        return fresh;
    } catch {
        return song.preview || null;
    }
};
