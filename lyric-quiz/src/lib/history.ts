import { supabase } from './supabase';
import { User } from '@supabase/supabase-js';
import { GameStatus, Song } from '../types';

export const saveGameResult = async (
    user: User | null,
    song: Song,
    scorePercentage: number,
    status: GameStatus,
    timeLeft: number,
    usedHint: boolean,
    missingWords: string[]
) => {
    if (!user) return;

    try {
        await supabase.from('game_history').insert([
            {
                user_id: user.id,
                song_id: song.id.toString(),
                song_title: song.title,
                artist_name: song.artist.name,
                score_percentage: scorePercentage,
                status: status,
                time_left: timeLeft,
                used_hint: usedHint,
                missing_words: missingWords,
            },
        ]);
    } catch {}
};

export const saveFillyricsResult = async (
    user: User | null,
    song: Song,
    points: number,
    threshold: number,
    targetWords: number,
    status: GameStatus,
    sessionId: string,
    roundIndex: number,
    speedMultiplier: number
) => {
    if (!user) return;

    try {
        await supabase.from('history_fillyrics').insert([
            {
                session_id: sessionId,
                user_id: user.id,
                song_id: song.id.toString(),
                song_title: song.title,
                artist_name: song.artist.name,
                points: points,
                contract_threshold: threshold,
                target_words: targetWords,
                round_index: roundIndex,
                speed_multiplier: speedMultiplier,
                status: status === 'won' ? 'won' : 'lost',
            },
        ]);
    } catch (error) {
        console.error('Erreur de sauvegarde Supabase :', error);
    }
};

export const trackUserEvent = async (
    user: User | null,
    songId: string | number,
    artistName: string,
    actionType: 'skip' | 'commit' | 'won' | 'lost',
    durationMs: number
) => {
    if (!user) return;

    try {
        await supabase.from('user_events').insert([
            {
                user_id: user.id,
                song_id: songId.toString(),
                artist_name: artistName,
                action_type: actionType,
                duration_ms: durationMs,
            },
        ]);
    } catch (error) {
        console.error('Erreur télémétrie Supabase :', error);
    }
};

export const getSmartArtists = async (user: User | null): Promise<string[]> => {
    if (!user) return [];
    try {
        const { data, error } = await supabase.rpc('get_smart_artists_v2', { p_user_id: user.id });
        if (error || !data) return [];

        return data
            .filter((row: any) => row.affinity_score >= 0)
            .map((row: any) => row.artist_name);
    } catch (err) {
        console.error('Erreur récupération recommandations:', err);
        return [];
    }
};

export const saveBlindTestResult = async (
    user: User | null,
    sessionId: string,
    song: Song,
    roundIndex: number,
    status: 'won' | 'lost',
    timeLeft: number,
    pointsEarned: number,
    artistId: string,
    artistImage: string
) => {
    if (!user) return;

    try {
        await supabase.from('history_blindtest').insert([
            {
                session_id: sessionId,
                user_id: user.id,
                song_id: song.id.toString(),
                song_title: song.title,
                artist_name: song.artist.name,
                round_index: roundIndex,
                status: status,
                time_left: timeLeft,
                points_earned: pointsEarned,
                artist_id: artistId,
                artist_image: artistImage,
            },
        ]);
    } catch (error) {
        console.error('Erreur sauvegarde Blind Test :', error);
    }
};

const isMissingColumnError = (error: { code?: string } | null): boolean =>
    !!error && (error.code === '42703' || error.code === 'PGRST204');

export const saveBlindTestSession = async (
    user: User | null,
    sessionId: string,
    selection: any[],
    settings?: object
) => {
    if (!user || !selection || selection.length === 0) return;

    try {
        const row = {
            session_id: sessionId,
            user_id: user.id,
            selected_artists: selection,
        };
        let { error } = await supabase
            .from('blindtest_sessions')
            .insert([settings ? { ...row, settings } : row]);
        if (settings && isMissingColumnError(error)) {
            ({ error } = await supabase.from('blindtest_sessions').insert([row]));
        }
        if (error) console.error('Erreur sauvegarde Session Blind Test :', error);
    } catch (error) {
        console.error('Erreur sauvegarde Session Blind Test :', error);
    }
};

interface RowsResult {
    data: any[] | null;
    error: { code?: string; message?: string } | null;
}

export interface RecentGame {
    id: string;
    artists: any[];
    timestamp: number;
    settings?: unknown;
}

export const getRecentBlindTestSessions = async (user: User | null): Promise<RecentGame[]> => {
    if (!user) return [];

    try {
        const fetchRows = async (columns: string): Promise<RowsResult> =>
            (await supabase
                .from('blindtest_sessions')
                .select(columns)
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(30)) as unknown as RowsResult;

        let { data, error } = await fetchRows('session_id, selected_artists, settings, created_at');
        if (isMissingColumnError(error)) {
            ({ data, error } = await fetchRows('session_id, selected_artists, created_at'));
        }

        if (error || !data) {
            console.error('Erreur SQL récupération sessions :', error);
            return [];
        }

        const recentGames: RecentGame[] = [];
        const seenCombos = new Set<string>();

        for (const row of data) {
            const comboId = row.selected_artists
                .map((a: any) => a.id)
                .sort()
                .join('-');

            if (!seenCombos.has(comboId)) {
                seenCombos.add(comboId);

                recentGames.push({
                    id: row.session_id,
                    artists: row.selected_artists,
                    timestamp: new Date(row.created_at).getTime(),
                    settings: row.settings,
                });
            }

            if (recentGames.length >= 5) break;
        }

        return recentGames;
    } catch (err) {
        console.error('Erreur getRecentBlindTestSessions:', err);
        return [];
    }
};

const isMissingTableError = (error: { code?: string; message?: string } | null): boolean => {
    if (!error) return false;
    return (
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        error.code === '404' ||
        /404|does not exist|schema cache/i.test(error.message ?? '')
    );
};

export const saveFillyricsSession = async (
    user: User | null,
    sessionId: string,
    selection: any[],
    settings?: object
) => {
    if (!user || !selection || selection.length === 0) return;

    try {
        const row = {
            session_id: sessionId,
            user_id: user.id,
            selected_artists: selection,
        };
        let { error } = await supabase
            .from('fillyrics_sessions')
            .insert([settings ? { ...row, settings } : row]);
        if (settings && isMissingColumnError(error)) {
            ({ error } = await supabase.from('fillyrics_sessions').insert([row]));
        }
        if (error && !isMissingTableError(error)) {
            console.error('Erreur sauvegarde Session FILLyrics :', error);
        }
    } catch (error) {
        console.error('Erreur sauvegarde Session FILLyrics :', error);
    }
};

export const getRecentFillyricsSessions = async (user: User | null): Promise<RecentGame[]> => {
    if (!user) return [];

    try {
        const fetchRows = async (columns: string): Promise<RowsResult> =>
            (await supabase
                .from('fillyrics_sessions')
                .select(columns)
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(30)) as unknown as RowsResult;

        let { data, error } = await fetchRows('session_id, selected_artists, settings, created_at');
        if (isMissingColumnError(error)) {
            ({ data, error } = await fetchRows('session_id, selected_artists, created_at'));
        }

        if (error) {
            if (!isMissingTableError(error)) {
                console.error('Erreur SQL récupération sessions FILLyrics :', error);
            }
            return [];
        }
        if (!data) return [];

        const recentGames: RecentGame[] = [];
        const seenCombos = new Set<string>();

        for (const row of data) {
            const comboId = row.selected_artists
                .map((a: any) => a.id)
                .sort()
                .join('-');

            if (!seenCombos.has(comboId)) {
                seenCombos.add(comboId);

                recentGames.push({
                    id: row.session_id,
                    artists: row.selected_artists,
                    timestamp: new Date(row.created_at).getTime(),
                    settings: row.settings,
                });
            }

            if (recentGames.length >= 5) break;
        }

        return recentGames;
    } catch (err) {
        console.error('Erreur getRecentFillyricsSessions:', err);
        return [];
    }
};
