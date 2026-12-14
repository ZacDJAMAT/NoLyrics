import { useCallback, useEffect, useRef, useState } from 'react';
import { SelectionItem } from '@/pages/fillyrics/FillyricsLobbyScreen';
import { Song } from '@/types';
import {
    fetchLyrics,
    getArtistTopTracks,
    getSongById,
    getTopArtists,
    searchArtists,
} from '@/utils/api';
import { useAuth } from '@/contexts/AuthContext';
import { getEasyWinSongId, getSmartArtists } from '@/lib/history';

const shuffleArray = <T>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
};

export const useFillyricsPlaylist = (initialSelection: SelectionItem[], reloadKey: number) => {
    const { user } = useAuth();
    const [playlist, setPlaylist] = useState<Song[]>([]);
    const [currentRoundIndex, setCurrentRoundIndex] = useState(0);
    const [isMixing, setIsMixing] = useState(true);
    const [mixError, setMixError] = useState<string | null>(null);

    const [isFetchingMore, setIsFetchingMore] = useState(false);
    const [isCatalogExhausted, setIsCatalogExhausted] = useState(false);

    const candidatePool = useRef<Song[]>([]);

    const explorationPool = useRef<Song[]>([]);

    const loadedSongIds = useRef<Set<string | number>>(new Set());

    const recentArtistIds = useRef<string[]>([]);

    const allTimeArtistCounts = useRef<Record<string, number>>({});

    const calculateCandidateScore = useCallback((candidate: Song) => {
        const artistId = candidate.artist.id.toString();
        let score = Math.random();

        const playCount = recentArtistIds.current.filter((id) => id === artistId).length;

        score -= 0.4 * playCount;

        return score;
    }, []);

    const fetchNextBatch = useCallback(async (count: number = 10) => {
        const newTracks: Song[] = [];

        while (
            newTracks.length < count &&
            (candidatePool.current.length > 0 || explorationPool.current.length > 0)
        ) {
            const totalFetched = loadedSongIds.current.size + newTracks.length;
            const isExplorationSlot = (totalFetched + 1) % 5 === 0;

            let activePool = candidatePool;
            if (isExplorationSlot && explorationPool.current.length > 0) {
                activePool = explorationPool;
                console.log('🌍 [Queue Manager] Slot 20% activé : Exploration !');
            } else if (candidatePool.current.length === 0) {
                activePool = explorationPool;
            }

            const candidatesToScore = activePool.current.slice(0, 15);

            const totalSelected = loadedSongIds.current.size + newTracks.length;

            const maxAllowed = Math.max(2, Math.ceil((totalSelected + 1) * 0.3));

            const validCandidates = candidatesToScore.filter((c) => {
                const count = allTimeArtistCounts.current[c.artist.id.toString()] || 0;
                return count < maxAllowed;
            });

            const finalCandidates =
                validCandidates.length > 0 ? validCandidates : candidatesToScore;

            finalCandidates.sort((a, b) => {
                return calculateCandidateScore(b) - calculateCandidateScore(a);
            });

            const bestCandidate = finalCandidates[0];

            const indexToRemove = activePool.current.findIndex((c) => c.id === bestCandidate.id);
            if (indexToRemove !== -1) {
                activePool.current.splice(indexToRemove, 1);
            }

            if (loadedSongIds.current.has(bestCandidate.id)) continue;

            console.log(`🏆 [Sélectionné] ${bestCandidate.artist.name} - ${bestCandidate.title}`);

            try {
                const rawLyrics = await fetchLyrics(bestCandidate.artist.name, bestCandidate.title);
                if (rawLyrics && rawLyrics.trim().length > 50) {
                    const songWithLyrics: Song = {
                        ...bestCandidate,
                        cachedLyrics: rawLyrics,
                    };

                    newTracks.push(songWithLyrics);
                    loadedSongIds.current.add(bestCandidate.id);

                    const artistIdStr = bestCandidate.artist.id.toString();

                    allTimeArtistCounts.current[artistIdStr] =
                        (allTimeArtistCounts.current[artistIdStr] || 0) + 1;

                    recentArtistIds.current.push(artistIdStr);

                    if (recentArtistIds.current.length > 10) {
                        recentArtistIds.current.shift();
                    }
                }
            } catch (err) {}
        }

        if (candidatePool.current.length === 0 && explorationPool.current.length === 0) {
            setIsCatalogExhausted(true);
        }

        return newTracks;
    }, []);

    useEffect(() => {
        let ignore = false;

        const initPlaylist = async () => {
            setIsMixing(true);
            setMixError(null);
            setCurrentRoundIndex(0);
            setIsCatalogExhausted(false);
            candidatePool.current = [];
            loadedSongIds.current.clear();
            recentArtistIds.current = [];
            allTimeArtistCounts.current = {};

            try {
                const artists = initialSelection.filter((item) => item.type === 'artist');

                let allTracks: Song[] = [];

                if (artists.length > 0) {
                    const artistIdsToFetch = artists.map((a) => a.data.id);
                    const tracksArrays = await Promise.all(
                        artistIdsToFetch.map((id) => getArtistTopTracks(id, 100))
                    );
                    allTracks = tracksArrays.flat();

                    candidatePool.current = shuffleArray(allTracks);
                } else {
                    const smartArtistNames = await getSmartArtists(user);

                    if (smartArtistNames.length > 0) {
                        const topNames = smartArtistNames.slice(0, 4);
                        const smartTracksArrays = await Promise.all(
                            topNames.map(async (name) => {
                                const searchResult = await searchArtists(name, 1, 1);
                                if (searchResult.results.length > 0) {
                                    return await getArtistTopTracks(
                                        searchResult.results[0].id,
                                        100
                                    );
                                }
                                return [];
                            })
                        );
                        allTracks = smartTracksArrays.flat();

                        candidatePool.current = shuffleArray(allTracks);
                    } else {
                        try {
                            const trendingArtists = await getTopArtists(10);
                            if (trendingArtists.length > 0) {
                                const top3 = trendingArtists.slice(0, 3);
                                const rest = trendingArtists.slice(3, 8);

                                const [top3Arrays, restArrays] = await Promise.all([
                                    Promise.all(
                                        top3.map((artist) => getArtistTopTracks(artist.id, 1))
                                    ),
                                    Promise.all(
                                        rest.map((artist) => getArtistTopTracks(artist.id, 5))
                                    ),
                                ]);

                                allTracks = [
                                    ...allTracks,
                                    ...top3Arrays.flat(),
                                    ...restArrays.flat(),
                                ];
                            }
                        } catch (err) {
                            console.error('Erreur récupération tendances :', err);
                        }

                        if (allTracks.length === 0) {
                            const fallbackIds = ['4050205', '1188', '1063640'];
                            const fallbackArrays = await Promise.all(
                                fallbackIds.map((id) => getArtistTopTracks(id, 5))
                            );
                            allTracks = fallbackArrays.flat();
                        }

                        const top3Tracks = allTracks.slice(0, 3);
                        const remainingTracks = shuffleArray(allTracks.slice(3));
                        candidatePool.current = [...top3Tracks, ...remainingTracks];
                    }

                    try {
                        const trendingArtists = await getTopArtists(20);
                        const explorationIds = trendingArtists
                            .sort(() => 0.5 - Math.random())
                            .slice(0, 3)
                            .map((a) => a.id);

                        const exploreArrays = await Promise.all(
                            explorationIds.map((id) => getArtistTopTracks(id, 10))
                        );
                        explorationPool.current = shuffleArray(exploreArrays.flat());
                    } catch (e) {
                        console.error('Erreur pool exploration', e);
                    }
                }

                if (ignore) return;

                const initialTracks = await fetchNextBatch(10);

                if (ignore) return;

                if (initialTracks.length === 0) {
                    throw new Error(
                        'Impossible de générer le mix : aucune des musiques ne possède de paroles valides.'
                    );
                }

                setPlaylist(initialTracks);
            } catch (err: any) {
                if (!ignore) setMixError(err.message || 'Erreur lors de la préparation du mix.');
            } finally {
                if (!ignore) setIsMixing(false);
            }
        };

        initPlaylist();

        return () => {
            ignore = true;
        };
    }, [initialSelection, reloadKey, fetchNextBatch]);

    const loadMore = useCallback(async () => {
        if (isFetchingMore || isCatalogExhausted || isMixing) return;

        setIsFetchingMore(true);
        const moreTracks = await fetchNextBatch(10);

        if (moreTracks.length > 0) {
            setPlaylist((prev) => [...prev, ...moreTracks]);
        }
        setIsFetchingMore(false);
    }, [isFetchingMore, isCatalogExhausted, isMixing, fetchNextBatch]);

    const nextRound = useCallback(() => {
        setCurrentRoundIndex((prev) => prev + 1);
    }, []);

    const pivotAlgorithm = useCallback(async (currentIndex: number) => {
        console.log('🚨 [PIVOT 180°] Hard Skips détectés ! On purge le buffer !');

        setIsFetchingMore(true);
        setPlaylist((prev) => prev.slice(0, currentIndex + 1));

        const SECURE_ARTISTS = ['215920', '4201083', '11800'];
        const secureArrays = await Promise.all(
            SECURE_ARTISTS.map((id) => getArtistTopTracks(id, 5))
        );
        candidatePool.current = [...shuffleArray(secureArrays.flat()), ...candidatePool.current];

        setIsCatalogExhausted(false);
        setIsFetchingMore(false);
    }, []);

    const defibrillatorAlgorithm = useCallback(
        async (currentIndex: number) => {
            console.log(
                "⚡ [DÉFIBRILLATEUR] Joueur en détresse ! Injection d'une victoire garantie !"
            );

            setIsFetchingMore(true);
            setPlaylist((prev) => prev.slice(0, currentIndex + 1));

            let newTracks: Song[] = [];

            const easySongId = await getEasyWinSongId(user);

            if (easySongId) {
                const song = await getSongById(easySongId);
                if (song) newTracks.push(song);
            }

            if (newTracks.length === 0) {
                const fallbackTracks = await getArtistTopTracks('1063640', 1);
                newTracks = fallbackTracks;
            }

            candidatePool.current = [...newTracks, ...candidatePool.current];
            setIsCatalogExhausted(false);
            setIsFetchingMore(false);
        },
        [user]
    );

    return {
        playlist,
        currentSong: playlist[currentRoundIndex],
        nextSong: playlist[currentRoundIndex + 1] || null,
        currentRoundIndex,
        totalRounds: playlist.length,
        isMixing,
        mixError,
        nextRound,
        isLastRound: currentRoundIndex === playlist.length - 1,
        loadMore,
        isFetchingMore,
        isCatalogExhausted,
        pivotAlgorithm,
        defibrillatorAlgorithm,
    };
};
