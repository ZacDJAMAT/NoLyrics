import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.ts';

export interface WordStat {
    word: string;
    missCount: number;
    successRate: number;
}

export interface GlobalSongStats {
    totalPlays: number;
    averageScore: number;
    perfectScores: number;
    wordStats: Record<string, WordStat>;
    hardestWord: WordStat | null;
}

export function useSongStats(songId: string | undefined) {
    const [stats, setStats] = useState<GlobalSongStats | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);

    useEffect(() => {
        if (!songId) return;

        const fetchStats = async () => {
            setIsLoading(true);
            try {
                const { data, error } = await supabase
                    .from('game_history')
                    .select('score_percentage, missing_words')
                    .eq('song_id', songId);

                if (error) throw error;

                if (!data || data.length === 0) {
                    setStats({
                        totalPlays: 0,
                        averageScore: 0,
                        perfectScores: 0,
                        wordStats: {},
                        hardestWord: null,
                    });
                    return;
                }

                const totalPlays = data.length;
                let totalScore = 0;
                let perfectScores = 0;
                const missCounts: Record<string, number> = {};

                data.forEach((game) => {
                    totalScore += game.score_percentage;
                    if (game.score_percentage === 100) perfectScores++;

                    if (Array.isArray(game.missing_words)) {
                        game.missing_words.forEach((word: string) => {
                            missCounts[word] = (missCounts[word] || 0) + 1;
                        });
                    }
                });

                const wordStats: Record<string, WordStat> = {};
                let hardestWord: WordStat | null = null;
                let maxMisses = -1;

                Object.entries(missCounts).forEach(([word, missCount]) => {
                    const successRate = Math.round(((totalPlays - missCount) / totalPlays) * 100);

                    const stat = { word, missCount, successRate };
                    wordStats[word] = stat;

                    if (missCount > maxMisses) {
                        maxMisses = missCount;
                        hardestWord = stat;
                    }
                });

                setStats({
                    totalPlays,
                    averageScore: Math.round(totalScore / totalPlays),
                    perfectScores,
                    wordStats,
                    hardestWord,
                });
            } catch (error) {
                console.error('Erreur lors de la récupération des statistiques globales :', error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchStats();
    }, [songId]);

    return { stats, isLoading };
}
