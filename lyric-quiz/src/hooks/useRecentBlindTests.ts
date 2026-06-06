import { useCallback, useEffect, useState } from 'react';
import { SelectionItem } from '@/pages/fillyrics/FillyricsLobbyScreen';

export interface RecentGame {
    id: string;
    artists: SelectionItem[];
    timestamp: number;
}

const STORAGE_KEY = 'recent_blindtests';

export const useRecentBlindTests = () => {
    const [recentGames, setRecentGames] = useState<RecentGame[]>([]);

    useEffect(() => {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            try {
                setRecentGames(JSON.parse(stored));
            } catch (e) {
                console.error("Erreur lors de la lecture de l'historique :", e);
            }
        }
    }, []);

    const saveSelection = useCallback((selection: SelectionItem[]) => {
        if (!selection || selection.length === 0) return;

        const uniqueId = selection
            .map((s) => s.id)
            .sort()
            .join('-');

        setRecentGames((prev) => {
            const filtered = prev.filter((game) => game.id !== uniqueId);

            const newGame: RecentGame = {
                id: uniqueId,
                artists: selection,
                timestamp: Date.now(),
            };

            const updated = [newGame, ...filtered].slice(0, 5);

            localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
            return updated;
        });
    }, []);

    return { recentGames, saveSelection };
};
