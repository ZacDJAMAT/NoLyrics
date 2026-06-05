import { SearchResult, LRCLIBTrack } from '../types';
import { Song, Artist } from '../types';
import { supabase } from '@/lib/supabase';

export const searchSongs = async (
    searchQuery: string,
    pageNumber: number,
    limit: number = 12
): Promise<SearchResult> => {
    if (!searchQuery) return { results: [], total: 0 };

    const index = (pageNumber - 1) * limit;

    try {
        const response = await fetch(
            `/api/deezer/search?q=${encodeURIComponent(searchQuery)}&limit=${limit}&index=${index}`
        );
        if (!response.ok) throw new Error('Erreur réseau Deezer');

        const data = await response.json();

        return {
            results: data.data || [],
            total: data.total || 0,
        };
    } catch {
        throw new Error('Impossible de récupérer les résultats de recherche.');
    }
};

export const searchArtists = async (
    query: string,
    page: number = 1,
    limit: number = 12
): Promise<{ results: Artist[]; total: number }> => {
    try {
        const startIndex = (page - 1) * limit;
        const response = await fetch(
            `/api/deezer/search/artist?q=${encodeURIComponent(query)}&index=${startIndex}&limit=${limit}`
        );

        if (!response.ok) throw new Error('Erreur réseau Deezer');

        const data = await response.json();

        if (data.error) throw new Error(data.error.message);

        const artists: Artist[] = data.data.map((artist: any) => ({
            id: artist.id,
            name: artist.name,
            picture_xl: artist.picture_xl || artist.picture_medium || artist.picture_small || '',
        }));

        return {
            results: artists,
            total: data.total || 0,
        };
    } catch (error) {
        throw error;
    }
};

export const fetchLyrics = async (artist: string, title: string): Promise<string | null> => {
    // 1. On standardise les noms pour éviter les doublons dus aux majuscules/espaces
    const cleanArtist = artist.toLowerCase().trim();
    const cleanTitle = title.toLowerCase().trim();

    try {
        // ==========================================
        // ⚡ PHASE 1 : RECHERCHE DANS NOTRE CACHE (Ultra-Rapide)
        // ==========================================
        const { data: cachedData, error: cacheError } = await supabase
            .from('lyrics_cache')
            .select('has_lyrics, lyrics_text')
            .eq('artist_name', cleanArtist)
            .eq('title', cleanTitle)
            .single();

        if (!cacheError && cachedData) {
            // Si on a déjà cherché cette musique et qu'elle n'a PAS de paroles
            // on bloque instantanément la recherche pour faire gagner du temps à l'algorithme !
            if (!cachedData.has_lyrics) {
                console.log(`⚡ [Cache Hit] ${artist} - ${title} : Rejeté (Instrumental)`);
                return null;
            }

            // Si elle a des paroles, on les sert instantanément !
            console.log(`⚡ [Cache Hit] ${artist} - ${title} : Paroles trouvées !`);
            return cachedData.lyrics_text;
        }

        // ==========================================
        // 🌍 PHASE 2 : RECHERCHE API EXTERNE (Si pas dans le cache)
        // ==========================================
        console.log(`🌍 [API Fetch] Recherche externe pour ${artist} - ${title}...`);

        // (Ici j'utilise LRCLIB par défaut car c'est la meilleure pour les paroles synchronisées,
        // tu peux adapter avec ton API exacte si tu utilises OVHcs ou autre)
        const query = `${artist} ${title}`;
        const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
        const response = await fetch(url);

        if (!response.ok) throw new Error('API externe indisponible');
        const data = await response.json();

        let foundLyrics: string | null = null;

        if (data && data.length > 0) {
            // On privilégie les paroles synchronisées, sinon on prend le texte brut
            const bestMatch = data.find((t: any) => t.syncedLyrics) || data[0];
            foundLyrics = bestMatch.syncedLyrics || bestMatch.plainLyrics || null;
        }

        // ==========================================
        // 💾 PHASE 3 : SAUVEGARDE DANS LE CACHE
        // ==========================================
        const hasLyrics = !!(foundLyrics && foundLyrics.trim().length > 50);

        // On lance la sauvegarde en tâche de fond (sans 'await') pour ne pas ralentir le joueur
        supabase
            .from('lyrics_cache')
            .insert([
                {
                    artist_name: cleanArtist,
                    title: cleanTitle,
                    has_lyrics: hasLyrics,
                    lyrics_text: hasLyrics ? foundLyrics : null,
                },
            ])
            .then(({ error }) => {
                // On ignore le code 23505 (Violation de contrainte Unique) car ça veut juste dire
                // que quelqu'un d'autre a mis en cache la musique en même temps
                if (error && error.code !== '23505') {
                    console.error('Erreur de mise en cache Supabase:', error);
                }
            });

        return hasLyrics ? foundLyrics : null;
    } catch (error) {
        console.error(`Erreur fetchLyrics (${artist} - ${title}):`, error);
        return null;
    }
};

export const getSongById = async (id: string | number): Promise<Song | null> => {
    try {
        const response = await fetch(`/api/deezer/track/${id}`);
        if (!response.ok) throw new Error('Erreur réseau Deezer');

        const track = await response.json();

        if (track.error) return null;

        return {
            id: track.id,
            title: track.title,
            artist: {
                name: track.artist.name,
                id: '',
                picture_xl: '',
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
        };
    } catch {
        return null;
    }
};

export const getArtistTopTracks = async (
    artistId: string | number,
    limit: number = 10
): Promise<Song[]> => {
    try {
        const response = await fetch(`/api/deezer/artist/${artistId}/top?limit=${limit}`);
        if (!response.ok) throw new Error('Erreur réseau Deezer (Top Artist)');

        const data = await response.json();

        if (data.error || !data.data) return [];

        return data.data.map((track: any) => ({
            id: track.id,
            title: track.title,
            artist: {
                name: track.artist.name,
                id: track.artist.id,
                picture_xl: '',
            },
            album: {
                cover_small: track.album.cover_small || '',
                cover_xl: track.album.cover_xl || track.album.cover_medium || '',
            },
            duration: track.duration,
            preview: track.preview || '',
        }));
    } catch {
        return [];
    }
};

export const getTopArtists = async (limit: number = 50): Promise<Artist[]> => {
    try {
        // 1. Première tentative : avec une limite sûre (50 passe mieux que 100 sur Deezer)
        let response = await fetch(`/api/deezer/chart/0/artists?limit=${limit}`);
        let data = await response.json();

        // 2. Fallback 1 : Si Deezer bug et renvoie vide, on tente sans limite
        if (!data.error && (!data.data || data.data.length === 0)) {
            response = await fetch(`/api/deezer/chart/0/artists`);
            data = await response.json();
        }

        // 3. Fallback 2 : Le Chart Global qui lui ne plante jamais
        if (!data.error && (!data.data || data.data.length === 0)) {
            response = await fetch(`/api/deezer/chart/0`);
            const globalData = await response.json();
            if (globalData.artists && globalData.artists.data) {
                data = globalData.artists; // On cible la section artistes
            }
        }

        if (data.error || !data.data) return [];

        return data.data.map((artist: any) => ({
            id: artist.id,
            name: artist.name,
            picture_xl: artist.picture_xl || artist.picture_medium || artist.picture_small || '',
        }));
    } catch {
        return [];
    }
};

export const fetchSurvivalLyrics = async (
    artistName: string,
    trackTitle: string
): Promise<LRCLIBTrack | null> => {
    try {
        const searchQuery = `${artistName} ${trackTitle}`;
        const response = await fetch(
            `https://lrclib.net/api/search?q=${encodeURIComponent(searchQuery)}`
        );
        if (!response.ok) throw new Error('Erreur réseau LRCLIB');

        const data: LRCLIBTrack[] = await response.json();

        // On cherche une piste qui possède OBLIGATOIREMENT des paroles synchronisées
        const trackWithSyncedLyrics = data.find(
            (track) => track.syncedLyrics && track.syncedLyrics.trim() !== ''
        );

        return trackWithSyncedLyrics || null;
    } catch {
        return null; // Échec silencieux pour le flow continu
    }
};
