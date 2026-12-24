import { fetchLyrics, getArtistTopTracks } from '@/utils/api';
import { Song } from '@/types';

export const buildFillyricsOnlinePlaylist = async (
    artistIds: (string | number)[],
    songCount: number = 10
): Promise<Song[]> => {
    const tracksArrays = await Promise.all(artistIds.map((id) => getArtistTopTracks(id, 50)));
    const ownTracks = tracksArrays.flatMap((tracks, i) =>
        tracks.filter((t) => t.artist.id.toString() === artistIds[i].toString())
    );
    const seen = new Set<string>();
    const tracks = ownTracks.filter((t) => {
        const key = t.id.toString();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    tracks.sort(() => Math.random() - 0.5);

    const songs: Song[] = [];
    for (const track of tracks) {
        if (songs.length >= songCount) break;
        try {
            const lyrics = await fetchLyrics(track.artist.name, track.title);
            if (lyrics && lyrics.trim().length > 50) {
                songs.push({ ...track, cachedLyrics: lyrics });
            }
        } catch {
            // skip track
        }
    }
    return songs;
};
