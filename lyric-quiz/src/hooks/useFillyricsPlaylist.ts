import { useCallback, useEffect, useRef, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { SelectionItem } from '@/pages/fillyrics/FillyricsLobbyScreen';
import { Song } from '@/types';
import { fetchLyrics, getArtistTopTracks, getTopArtists, searchArtists } from '@/utils/api';
import { useAuth } from '@/contexts/AuthContext';
import { getSmartArtists } from '@/lib/history';

export type FillyricsPlaylistStatus = 'mixing' | 'ready' | 'loading' | 'exhausted' | 'error';

const BUFFER_TARGET = 5;
const MAX_PARALLEL_FETCHES = 3;
const EXPLORATION_EVERY = 5;
const MIN_LYRICS_LENGTH = 50;
const FALLBACK_ARTIST_IDS = ['4050205', '1188', '1063640'];
const NO_LYRICS_ERROR =
    'Impossible de générer le mix : aucune des musiques ne possède de paroles valides.';

const shuffleArray = <T>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
};

const normalize = (value: string) =>
    value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

const cleanTitle = (title: string) =>
    title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/\s-\s.*(live|remaster).*$/i, '');

const songKey = (song: Song) =>
    `${normalize(song.artist.name)}|${normalize(cleanTitle(song.title))}`;

const dedupe = (songs: Song[]): Song[] => {
    const ids = new Set<string>();
    const keys = new Set<string>();
    return songs.filter((song) => {
        const id = String(song.id);
        const key = songKey(song);
        if (ids.has(id) || keys.has(key)) return false;
        ids.add(id);
        keys.add(key);
        return true;
    });
};

const roundRobin = (groups: Song[][]): Song[] => {
    const queues = groups.map((group) => shuffleArray(group)).filter((q) => q.length > 0);
    const result: Song[] = [];
    let i = 0;
    while (queues.some((q) => i < q.length)) {
        for (const q of queues) {
            if (i < q.length) result.push(q[i]);
        }
        i++;
    }
    return result;
};

const settledTracks = async (ids: (string | number)[], limit: number): Promise<Song[][]> => {
    const settled = await Promise.allSettled(ids.map((id) => getArtistTopTracks(id, limit)));
    return settled.map((r) => (r.status === 'fulfilled' ? r.value : []));
};

const buildForYouGroups = async (user: User | null): Promise<Song[][]> => {
    try {
        const smartArtistNames = await getSmartArtists(user);
        if (smartArtistNames.length > 0) {
            const settled = await Promise.allSettled(
                smartArtistNames.slice(0, 4).map(async (name) => {
                    const searchResult = await searchArtists(name, 1, 1);
                    if (searchResult.results.length === 0) return [];
                    return getArtistTopTracks(searchResult.results[0].id, 100);
                })
            );
            const groups = settled.map((r) => (r.status === 'fulfilled' ? r.value : []));
            if (groups.some((g) => g.length > 0)) return groups;
        }
    } catch (err) {
        console.error('Erreur récupération artistes recommandés :', err);
    }

    try {
        const trendingArtists = await getTopArtists(10);
        if (trendingArtists.length > 0) {
            const [top3, rest] = await Promise.all([
                settledTracks(
                    trendingArtists.slice(0, 3).map((a) => a.id),
                    1
                ),
                settledTracks(
                    trendingArtists.slice(3, 8).map((a) => a.id),
                    5
                ),
            ]);
            const groups = [...top3, ...rest];
            if (groups.some((g) => g.length > 0)) return groups;
        }
    } catch (err) {
        console.error('Erreur récupération tendances :', err);
    }

    return settledTracks(FALLBACK_ARTIST_IDS, 5);
};

const buildExplorationTracks = async (): Promise<Song[]> => {
    try {
        const trendingArtists = await getTopArtists(20);
        const explorationIds = shuffleArray(trendingArtists)
            .slice(0, 3)
            .map((a) => a.id);
        const groups = await settledTracks(explorationIds, 10);
        return shuffleArray(groups.flat());
    } catch (err) {
        console.error('Erreur pool exploration', err);
        return [];
    }
};

const mergeExploration = (main: Song[], exploration: Song[]): Song[] => {
    const result: Song[] = [];
    let mainIndex = 0;
    let exploreIndex = 0;
    while (mainIndex < main.length || exploreIndex < exploration.length) {
        const isExplorationSlot = (result.length + 1) % EXPLORATION_EVERY === 0;
        if ((isExplorationSlot || mainIndex >= main.length) && exploreIndex < exploration.length) {
            result.push(exploration[exploreIndex++]);
        } else {
            result.push(main[mainIndex++]);
        }
    }
    return result;
};

const buildCandidates = async (selection: SelectionItem[], user: User | null) => {
    const artists = selection.filter((item) => item.type === 'artist');

    if (artists.length > 0) {
        const groups = await settledTracks(
            artists.map((a) => a.data.id),
            100
        );
        // Keep only tracks whose main artist is the selected one (no features/remixes of others).
        const ownGroups = groups.map((tracks, i) =>
            tracks.filter((t) => t.artist.id.toString() === artists[i].data.id.toString())
        );
        return dedupe(roundRobin(ownGroups));
    }

    const [groups, exploration] = await Promise.all([
        buildForYouGroups(user),
        buildExplorationTracks(),
    ]);
    return dedupe(mergeExploration(roundRobin(groups), exploration));
};

export const useFillyricsPlaylist = (selection: SelectionItem[]) => {
    const { user } = useAuth();
    const [ready, setReady] = useState<Song[]>([]);
    const [isMixing, setIsMixing] = useState(true);
    const [inflight, setInflight] = useState(0);
    const [candidatesLeft, setCandidatesLeft] = useState(0);
    const [hasEverBeenReady, setHasEverBeenReady] = useState(false);
    const [mixError, setMixError] = useState<string | null>(null);

    const candidatesRef = useRef<Song[]>([]);
    const readyCountRef = useRef(0);
    const inflightRef = useRef(0);
    const pumpingRef = useRef(false);
    const generationRef = useRef(0);
    const userRef = useRef(user);
    const selectionRef = useRef(selection);

    useEffect(() => {
        userRef.current = user;
        selectionRef.current = selection;
    });

    const syncCounters = useCallback(() => {
        setInflight(inflightRef.current);
        setCandidatesLeft(candidatesRef.current.length);
    }, []);

    const pump = useCallback(() => {
        if (pumpingRef.current) return;
        pumpingRef.current = true;
        const generation = generationRef.current;

        while (
            candidatesRef.current.length > 0 &&
            inflightRef.current < MAX_PARALLEL_FETCHES &&
            readyCountRef.current + inflightRef.current < BUFFER_TARGET
        ) {
            const candidate = candidatesRef.current.shift() as Song;
            inflightRef.current += 1;

            fetchLyrics(candidate.artist.name, candidate.title)
                .catch(() => null)
                .then((rawLyrics) => {
                    if (generation !== generationRef.current) return;
                    inflightRef.current -= 1;
                    if (rawLyrics && rawLyrics.trim().length >= MIN_LYRICS_LENGTH) {
                        readyCountRef.current += 1;
                        setReady((prev) => [...prev, { ...candidate, cachedLyrics: rawLyrics }]);
                        setHasEverBeenReady(true);
                    }
                    syncCounters();
                    pump();
                });
        }

        pumpingRef.current = false;
        syncCounters();
    }, [syncCounters]);

    const selectionKey = selection.map((s) => s.id).join(',');

    useEffect(() => {
        generationRef.current += 1;
        const generation = generationRef.current;

        candidatesRef.current = [];
        readyCountRef.current = 0;
        inflightRef.current = 0;
        pumpingRef.current = false;
        setReady([]);
        setIsMixing(true);
        setHasEverBeenReady(false);
        setMixError(null);
        syncCounters();

        buildCandidates(selectionRef.current, userRef.current)
            .then((candidates) => {
                if (generation !== generationRef.current) return;
                candidatesRef.current = candidates;
                setIsMixing(false);
                pump();
            })
            .catch((err: unknown) => {
                if (generation !== generationRef.current) return;
                setMixError(
                    err instanceof Error ? err.message : 'Erreur lors de la préparation du mix.'
                );
                setIsMixing(false);
            });

        return () => {
            generationRef.current += 1;
        };
    }, [selectionKey, pump, syncCounters]);

    const advance = useCallback(() => {
        if (readyCountRef.current === 0) return;
        readyCountRef.current -= 1;
        setReady((prev) => prev.slice(1));
        pump();
    }, [pump]);

    const isDrained = !isMixing && candidatesLeft === 0 && inflight === 0 && ready.length === 0;

    let status: FillyricsPlaylistStatus;
    let error: string | null = mixError;
    if (mixError) status = 'error';
    else if (isMixing) status = 'mixing';
    else if (ready.length > 0) status = 'ready';
    else if (isDrained) {
        status = hasEverBeenReady ? 'exhausted' : 'error';
        if (!hasEverBeenReady) error = NO_LYRICS_ERROR;
    } else status = 'loading';

    return {
        currentSong: ready[0] ?? null,
        nextSong: ready[1] ?? null,
        status,
        error,
        hasNext: ready.length > 1,
        isLoadingNext: ready.length <= 1 && (inflight > 0 || candidatesLeft > 0),
        advance,
    };
};
