export interface Artist {
    id: number | string;
    name: string;
    picture_xl: string;
}

export interface Album {
    cover_small: string;
    cover_xl: string;
}

export interface Song {
    id: number | string;
    title: string;
    artist: Artist;
    album: Album;
    duration: number;
    preview?: string;
    cachedLyrics?: string;
}

export interface SearchResult {
    results: Song[];
    total: number;
}

export interface Word {
    original: string;
    normalized: string;
    isFound: boolean;
    isHinted?: boolean;
    isHidden?: boolean;
}

export interface ParsedLyricsResult {
    parsedLyrics: Word[][];
    totalWords: number;
}

export type GameStatus = 'idle' | 'ready' | 'playing' | 'won' | 'lost';

export interface LRCLIBTrack {
    id: number;
    trackName: string;
    artistName: string;
    plainLyrics: string | null;
    syncedLyrics?: string | null;
}

export interface SyncedLine {
    timeMs: number;
    text: string;
    words: Word[];
}

export interface SyncedLyricsResult {
    lines: SyncedLine[];
    totalHiddenWords: number;
}

export type MatchStatus = 'waiting' | 'playing' | 'finished';

export interface PlayerState {
    id: string;
    username: string;
    score: number;
    has_finished: boolean;
    has_abandoned: boolean;
    last_answered_round: number;
    ready_round?: number;
    contracts?: number[];
}

export interface MultiplayerMatch {
    id: string;
    host_id: string;
    playlist: Song[];
    status: MatchStatus;
    created_at: string;
    rematch_id: string | null;
    players: Record<string, PlayerState>;
    artists_selection: any[];
    started_at: string | null;
    settings?: object | null;

    sync_round_index: number;
    sync_round_status: 'playing' | 'transition';
    sync_round_ends_at: string;
}
