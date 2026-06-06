import { useEffect, useState } from 'react';
import { Song } from '../types';

export function useTrendingSongs() {
    const [trendingSongs, setTrendingSongs] = useState<Song[]>([]);
    const [isLoadingTrending, setIsLoadingTrending] = useState<boolean>(true);
    const [trendingError, setTrendingError] = useState<string | null>(null);

    useEffect(() => {
        const fetchTrending = async () => {
            try {
                setIsLoadingTrending(true);
                setTrendingError(null);

                const response = await fetch('/api/deezer/playlist/1109890291');

                if (!response.ok) {
                    throw new Error('Erreur lors de la récupération des tendances');
                }

                const data = await response.json();

                if (data && data.tracks && data.tracks.data) {
                    const top100 = data.tracks.data.slice(0, 100);

                    const formattedSongs: Song[] = top100.map((track: any) => ({
                        id: track.id,
                        title: track.title,
                        artist: {
                            name: track.artist.name,
                        },
                        album: {
                            cover_small: track.album.cover_small || '',

                            cover_xl:
                                track.album.cover_xl ||
                                track.album.cover_medium ||
                                track.album.cover_small ||
                                '',
                        },
                        duration: track.duration,
                        preview: track.preview || '',
                    }));

                    setTrendingSongs(formattedSongs);
                } else {
                    throw new Error('Format de données inattendu');
                }
            } catch (err: any) {
                console.error('Erreur hook tendances:', err);
                setTrendingError(err.message || 'Impossible de charger les tendances');
            } finally {
                setIsLoadingTrending(false);
            }
        };

        fetchTrending();
    }, []);

    return { trendingSongs, isLoadingTrending, trendingError };
}
