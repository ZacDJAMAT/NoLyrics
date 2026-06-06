import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export interface Favorite {
    id: string;
    user_id: string;
    item_type: 'artist' | 'song';
    item_id: string;
    item_name: string;
    image_url: string;
}

export function useFavorites() {
    const { user } = useAuth();
    const [favorites, setFavorites] = useState<Favorite[]>([]);
    const [isLoadingFavs, setIsLoadingFavs] = useState<boolean>(true);

    const fetchFavorites = useCallback(async () => {
        if (!user) {
            setFavorites([]);
            setIsLoadingFavs(false);
            return;
        }

        setIsLoadingFavs(true);
        const { data, error } = await supabase
            .from('user_favorites')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Erreur lors de la récupération des favoris :', error);
        } else {
            setFavorites(data || []);
        }
        setIsLoadingFavs(false);
    }, [user]);

    useEffect(() => {
        fetchFavorites();
    }, [fetchFavorites]);

    const toggleFavorite = async (
        item_type: 'artist' | 'song',
        item_id: string,
        item_name: string,
        image_url: string
    ) => {
        if (!user) {
            alert('Tu dois être connecté pour ajouter des favoris !');
            return;
        }

        const existingFav = favorites.find(
            (f) => f.item_type === item_type && f.item_id === item_id
        );

        if (existingFav) {
            setFavorites((prev) => prev.filter((f) => f.id !== existingFav.id));

            const { error } = await supabase
                .from('user_favorites')
                .delete()
                .eq('id', existingFav.id);

            if (error) {
                console.error('Erreur suppression favori:', error);
                fetchFavorites();
            }
        } else {
            const tempId = `temp-${Date.now()}`;
            const newFav: Favorite = {
                id: tempId,
                user_id: user.id,
                item_type,
                item_id,
                item_name,
                image_url,
            };
            setFavorites((prev) => [newFav, ...prev]);

            const { data, error } = await supabase
                .from('user_favorites')
                .insert([{ user_id: user.id, item_type, item_id, item_name, image_url }])
                .select()
                .single();

            if (error) {
                console.error('Erreur ajout favori:', error);
                fetchFavorites();
            } else if (data) {
                setFavorites((prev) => prev.map((f) => (f.id === tempId ? data : f)));
            }
        }
    };

    const isFavorite = useCallback(
        (item_type: 'artist' | 'song', item_id: string) => {
            return favorites.some((f) => f.item_type === item_type && f.item_id === item_id);
        },
        [favorites]
    );

    return {
        favorites,
        isLoadingFavs,
        toggleFavorite,
        isFavorite,
        refreshFavorites: fetchFavorites,
    };
}
