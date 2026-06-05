import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Play, Clock, Loader2, Users } from 'lucide-react';
import SharedSearch from '@/components/shared/SharedSearch';
import ArtistCard from '@/components/shared/ArtistCard';
import { Artist } from '@/types';
import { SelectionItem } from '@/pages/fillyrics/FillyricsLobbyScreen';
import { createMatch } from '@/lib/multiplayer';
import { getArtistTopTracks } from '@/utils/api';
import { supabase } from '@/lib/supabase';

// 👉 NOUVEAUX IMPORTS POUR LA BASE DE DONNÉES
import { useAuth } from '@/contexts/AuthContext';
import { getRecentBlindTestSessions, RecentGame } from '@/lib/history';
import UserMenuButton from '@/components/layout/UserMenuButton.tsx';

export default function BlindTestLobbyScreen() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [selection, setSelection] = useState<SelectionItem[]>([]);

    // 👉 NOUVEAUX ÉTATS POUR SUPABASE
    const [recentGames, setRecentGames] = useState<RecentGame[]>([]);
    const [isLoadingRecent, setIsLoadingRecent] = useState(true);
    // État pour le bouton de chargement multijoueur
    const [isCreatingMatch, setIsCreatingMatch] = useState(false);

    // 👉 NOUVELLE FONCTION : Pré-générer la playlist et créer le duel
    const handleCreateMultiplayerMatch = async (finalSelection: SelectionItem[]) => {
        if (!user) return;
        setIsCreatingMatch(true);

        try {
            // 1. Récupérer les musiques de l'API (comme le fait le mode solo en coulisses)
            const artists = finalSelection.filter((item) => item.type === 'artist');
            const artistIds = artists.map((a) => a.data.id);
            const tracksArrays = await Promise.all(
                artistIds.map((id) => getArtistTopTracks(id, 50))
            );

            // 2. Filtrer les musiques valides
            const validTracks = tracksArrays
                .flat()
                .filter((track) => track.preview && track.preview.trim() !== '');

            if (validTracks.length === 0) {
                alert('Aucun extrait audio disponible pour ces artistes.');
                setIsCreatingMatch(false);
                return;
            }

            // 3. Mélanger la playlist
            const shuffledPlaylist = validTracks.sort(() => Math.random() - 0.5);

            // 4. 👉 NOUVEAU : Récupérer le pseudo de l'Hôte pour l'afficher dans le salon
            let hostUsername = 'Joueur Inconnu';
            try {
                const { data } = await supabase
                    .from('profiles')
                    .select('username')
                    .eq('id', user.id)
                    .single();
                if (data?.username) hostUsername = data.username;
            } catch (e) {
                // S'il n'a pas de profil (ex: invité non configuré), on garde "Joueur Inconnu"
            }

            // 5. 👉 NOUVEAU : Créer le match avec la nouvelle signature (pseudo + sélection d'artistes)
            const matchId = await createMatch(
                user.id,
                hostUsername,
                shuffledPlaylist,
                finalSelection
            );

            if (matchId) {
                // 6. Rediriger vers notre nouvelle salle d'attente
                navigate(`/mode/blindtest/multi/${matchId}`);
            } else {
                alert('Erreur lors de la création du match.');
            }
        } catch (err) {
            console.error('Erreur création multi :', err);
            alert('Erreur lors de la création.');
        } finally {
            setIsCreatingMatch(false);
        }
    };

    // 👉 RÉCUPÉRATION DES PARTIES RÉCENTES AU CHARGEMENT
    useEffect(() => {
        const fetchRecentGames = async () => {
            setIsLoadingRecent(true);
            const games = await getRecentBlindTestSessions(user);
            setRecentGames(games);
            setIsLoadingRecent(false);
        };
        fetchRecentGames();
    }, [user]);

    const toggleSelection = (item: Artist) => {
        const itemId = item.id.toString();
        const exists = selection.find((s) => s.id === itemId);

        if (exists) {
            setSelection((prev) => prev.filter((s) => s.id !== itemId));
        } else {
            const newItem: SelectionItem = {
                id: itemId,
                type: 'artist',
                name: item.name,
                image: item.picture_xl,
                data: item,
            };
            setSelection((prev) => [newItem, ...prev]);
        }
    };

    const handleStartGame = (finalSelection: SelectionItem[]) => {
        // Plus besoin de sauvegarder en local ici, la base de données s'en charge en jeu !
        navigate('/mode/blindtest/play', { state: { selection: finalSelection } });
    };

    return (
        <div className="bg-background text-foreground min-h-screen p-6 pb-32">
            <header className="border-border relative mb-8 flex flex-col items-center border-b pb-8">
                <div className="absolute top-0 left-0 z-20">
                    <Button
                        variant="back"
                        onClick={() => navigate('/')}
                        className="font-texte px-2 text-base md:px-3 md:text-lg"
                    >
                        <ArrowLeft className="h-5 w-5 md:mr-1" />
                        <span className="hidden sm:inline">Retour au Hub</span>
                    </Button>
                </div>
                <div className="absolute top-0 right-0 z-20">
                    <UserMenuButton />
                </div>

                <h1 className="font-titre titre-neon-primary mt-12 mb-2 text-center text-5xl tracking-widest drop-shadow-[0_0_20px_rgba(232,28,255,0.4)] sm:text-6xl md:mb-4 md:text-8xl">
                    BLIND TEST
                </h1>
            </header>

            {/* 👉 AFFICHAGE INTELLIGENT DES SÉLECTIONS RÉCENTES (OU DU CHARGEMENT) */}
            {isLoadingRecent ? (
                <div className="mb-12 flex h-32 items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-white/30" />
                </div>
            ) : (
                recentGames.length > 0 && (
                    <div className="animate-in fade-in slide-in-from-top-4 mx-auto mb-12 w-full max-w-7xl duration-500">
                        <div className="mb-2 flex items-center justify-center gap-2 pl-2 md:justify-start">
                            <Clock className="h-5 w-5 text-white/50" />
                            <h2 className="font-titre text-xl tracking-widest text-white/50 uppercase">
                                Rejouer une sélection
                            </h2>
                        </div>

                        {/* On cache la scrollbar tout en gardant le défilement actif */}
                        <div className="flex snap-x items-start gap-4 overflow-x-auto pb-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {recentGames.map((game: RecentGame) => (
                                <div
                                    key={game.id}
                                    className="flex max-w-[320px] min-w-[320px] shrink-0 snap-start flex-col items-center rounded-3xl border border-white/10 bg-white/5 p-5 transition-colors hover:bg-white/10"
                                >
                                    <div className="mb-6 grid w-full grid-cols-5 justify-items-center gap-2">
                                        {game.artists.map((artist) => (
                                            <img
                                                key={artist.id}
                                                src={artist.image}
                                                alt={artist.name}
                                                title={artist.name}
                                                className="h-12 w-12 rounded-full border-2 border-black object-cover shadow-lg transition-transform hover:scale-110"
                                            />
                                        ))}
                                    </div>

                                    {/* 👉 NOUVEAU : Double bouton (Solo et En Ligne) */}
                                    <div className="flex w-full gap-2">
                                        <Button
                                            variant="secondary"
                                            className="font-texte flex-1 rounded-full transition-transform hover:scale-105"
                                            onClick={() => handleStartGame(game.artists)}
                                        >
                                            <Play className="mr-2 h-4 w-4" fill="currentColor" />{' '}
                                            Solo
                                        </Button>

                                        <Button
                                            onClick={() =>
                                                handleCreateMultiplayerMatch(game.artists)
                                            }
                                            disabled={isCreatingMatch}
                                            className="font-texte bg-secondary text-secondary-foreground hover:bg-secondary/80 flex-1 rounded-full transition-transform hover:scale-105"
                                        >
                                            {isCreatingMatch ? (
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            ) : (
                                                <Users className="mr-2 h-4 w-4" />
                                            )}
                                            En ligne
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            )}

            {/* RECHERCHE */}
            <SharedSearch
                allowedTabs={['artists']}
                defaultTab="artists"
                renderArtistCard={(artist, isFavorite, onToggleFav) => (
                    <ArtistCard
                        key={`bt-artist-${artist.id}`}
                        artist={artist}
                        onClick={(a) => toggleSelection(a)}
                        isFavorite={isFavorite}
                        onToggleFavorite={onToggleFav}
                        isSelected={selection.some((s) => s.id === artist.id.toString())}
                    />
                )}
            />

            {/* BOUTONS FLOTTANTS GÉNÉRER */}
            {selection.length > 0 && (
                <div className="animate-in slide-in-from-bottom-10 fixed bottom-8 left-1/2 z-50 flex -translate-x-1/2 gap-4">
                    {/* Bouton Solo (Léger) */}
                    <Button
                        onClick={() => handleStartGame(selection)}
                        variant="secondary"
                        className="font-titre rounded-full px-6 py-6 text-xl transition-all hover:scale-105"
                    >
                        <Play className="mr-2 h-6 w-6" fill="currentColor" />
                        SOLO ({selection.length})
                    </Button>

                    {/* Bouton Duel (Principal et Fluorescent) */}
                    <Button
                        onClick={() => handleCreateMultiplayerMatch(selection)}
                        disabled={isCreatingMatch}
                        className="bg-secondary hover:bg-secondary/80 text-secondary-foreground font-titre rounded-full px-8 py-6 text-xl shadow-[0_0_30px_rgba(64,201,255,0.5)] transition-all hover:scale-105"
                    >
                        {isCreatingMatch ? (
                            <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                        ) : (
                            <Users className="mr-2 h-6 w-6" />
                        )}
                        DUEL EN LIGNE
                    </Button>
                </div>
            )}
        </div>
    );
}
