import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Clock, Loader2, Play, Sparkles, Users, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { createMatch } from '@/lib/multiplayer';
import { buildFillyricsOnlinePlaylist } from '@/lib/fillyricsOnline';
import { getRecentFillyricsSessions, RecentGame } from '@/lib/history';
import SharedSearch from '@/components/shared/SharedSearch';
import ArtistCard from '@/components/shared/ArtistCard';
import { Artist } from '@/types';
import { Button } from '@/components/ui/button';
import UserMenuButton from '@/components/layout/UserMenuButton';
import { AnimatePresence, motion } from 'framer-motion';
import { useFavorites } from '@/hooks/useFavorites';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export interface SelectionItem {
    id: string;
    type: 'artist';
    name: string;
    image: string;
    data: Artist;
}

const MAX_ITEMS = 10;

export default function FillyricsLobbyScreen() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const [selection, setSelection] = useState<SelectionItem[]>([]);

    const [recentGames, setRecentGames] = useState<RecentGame[]>([]);
    const [isLoadingRecent, setIsLoadingRecent] = useState(true);
    const [isCreatingMatch, setIsCreatingMatch] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const { favorites, isLoadingFavs } = useFavorites();
    const favoriteArtistsCount = favorites.filter((f) => f.item_type === 'artist').length;
    const [isFavModalOpen, setIsFavModalOpen] = useState(false);

    const handleCreateOnline = async (finalSelection: SelectionItem[]) => {
        if (!user || finalSelection.length === 0) return;
        setIsCreatingMatch(true);
        try {
            const songs = await buildFillyricsOnlinePlaylist(finalSelection.map((s) => s.data.id));
            if (songs.length === 0) {
                alert('Aucune parole disponible pour ces artistes.');
                return;
            }

            let hostUsername = 'Joueur Inconnu';
            try {
                const { data } = await supabase
                    .from('profiles')
                    .select('username')
                    .eq('id', user.id)
                    .single();
                if (data?.username) hostUsername = data.username;
            } catch (e) {}

            const matchId = await createMatch(
                user.id,
                hostUsername,
                songs,
                finalSelection,
                'fill'
            );
            if (matchId) navigate(`/mode/fillyrics/multi/${matchId}`);
            else alert('Erreur lors de la création du match.');
        } catch (err) {
            console.error(err);
            alert('Erreur lors de la création du match.');
        } finally {
            setIsCreatingMatch(false);
        }
    };

    useEffect(() => {
        const fetchRecentGames = async () => {
            setIsLoadingRecent(true);
            const games = await getRecentFillyricsSessions(user);
            setRecentGames(games);
            setIsLoadingRecent(false);
        };
        fetchRecentGames();
    }, [user]);

    useEffect(() => {
        if (location.state?.error) {
            setErrorMessage(location.state.error);
            navigate(location.pathname, { replace: true, state: null });
        }
    }, [location, navigate]);

    useEffect(() => {
        if (!errorMessage) return;
        const timer = setTimeout(() => setErrorMessage(null), 5000);
        return () => clearTimeout(timer);
    }, [errorMessage]);

    const toggleSelection = (item: Artist) => {
        const itemId = item.id.toString();
        const exists = selection.find((s) => s.id === itemId);

        if (exists) {
            setSelection((prev) => prev.filter((s) => s.id !== itemId));
        } else {
            if (selection.length >= MAX_ITEMS) return;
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
        navigate('/mode/fillyrics/play', { state: { selection: finalSelection } });
    };

    const handleLaunchPourToi = () => {
        if (isLoadingFavs) return;
        if (favoriteArtistsCount < 5) {
            setIsFavModalOpen(true);
        } else {
            handleStartGame([]);
        }
    };

    const renderFavoritesModal = () => (
        <AlertDialog open={isFavModalOpen} onOpenChange={setIsFavModalOpen}>
            <AlertDialogContent className="border-secondary/50 bg-black/95 backdrop-blur-xl">
                <AlertDialogHeader>
                    <AlertDialogTitle className="font-titre titre-neon-secondary text-2xl uppercase">
                        Données insuffisantes
                    </AlertDialogTitle>
                    <AlertDialogDescription className="font-texte mt-2 text-base text-white/80">
                        Pour que l'algorithme{' '}
                        <span className="text-secondary font-bold">"Pour Toi"</span> puisse te créer
                        des contrats sur-mesure, tu dois ajouter au moins{' '}
                        <strong>5 artistes favoris</strong> à ton profil.
                        <br />
                        <br />
                        <span className="flex items-center gap-2">
                            Artistes actuels :{' '}
                            <strong
                                className={
                                    favoriteArtistsCount < 5 ? 'text-destructive' : 'text-secondary'
                                }
                            >
                                {favoriteArtistsCount} / 5
                            </strong>
                        </span>
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="mt-6">
                    <AlertDialogCancel className="font-texte border-white/10 bg-white/5 text-white hover:bg-white/10">
                        Fermer
                    </AlertDialogCancel>

                    <AlertDialogAction
                        onClick={() => setIsFavModalOpen(false)}
                        className="font-texte bg-secondary text-secondary-foreground hover:bg-secondary/80"
                    >
                        J'ai compris
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );

    return (
        <div className="bg-background text-foreground min-h-screen p-6 pb-32">
            {renderFavoritesModal()}
            <AnimatePresence>
                {errorMessage && (
                    <motion.div
                        initial={{ opacity: 0, y: -50, x: '-50%' }}
                        animate={{ opacity: 1, y: 0, x: '-50%' }}
                        exit={{ opacity: 0, y: -50, x: '-50%' }}
                        className="border-destructive/50 fixed top-6 left-1/2 z-50 flex w-[90%] max-w-md items-center justify-between gap-4 rounded-2xl border bg-black/80 p-4 shadow-[0_0_30px_rgba(255,42,95,0.3)] backdrop-blur-xl md:top-10"
                    >
                        <div className="flex items-center gap-3">
                            <AlertCircle className="text-destructive h-6 w-6 flex-shrink-0" />
                            <p className="font-texte text-sm text-white/90 md:text-base">
                                {errorMessage}
                            </p>
                        </div>
                        <button
                            onClick={() => setErrorMessage(null)}
                            className="text-white/50 transition-colors hover:text-white"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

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
                    FILLyrics
                </h1>
            </header>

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
                                            onClick={() => handleCreateOnline(game.artists)}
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

            <SharedSearch
                allowedTabs={['artists']}
                defaultTab="artists"
                renderArtistCard={(artist, isFavorite, onToggleFav) => (
                    <ArtistCard
                        key={`fill-artist-${artist.id}`}
                        artist={artist}
                        onClick={(a) => toggleSelection(a)}
                        isFavorite={isFavorite}
                        onToggleFavorite={onToggleFav}
                        isSelected={selection.some((s) => s.id === artist.id.toString())}
                    />
                )}
            />

            <div className="animate-in slide-in-from-bottom-10 fixed bottom-8 left-1/2 z-50 flex max-w-[95vw] -translate-x-1/2 items-center gap-4">
                {selection.length === 0 ? (
                    <Button
                        onClick={handleLaunchPourToi}
                        variant="secondary"
                        className="font-titre rounded-full px-8 py-6 text-xl transition-all hover:scale-105"
                    >
                        <Sparkles className="mr-2 h-6 w-6" />
                        POUR TOI
                    </Button>
                ) : (
                    <>
                        <div className="flex max-w-[40vw] items-center -space-x-2 overflow-x-auto rounded-full border border-white/10 bg-black/60 p-2 backdrop-blur-xl [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {selection.map((item) => (
                                <img
                                    key={item.id}
                                    src={item.image}
                                    alt={item.name}
                                    title={`Retirer ${item.name}`}
                                    onClick={() => toggleSelection(item.data)}
                                    className="hover:border-destructive h-10 w-10 shrink-0 cursor-pointer rounded-full border-2 border-black object-cover transition-all hover:scale-110 hover:opacity-70"
                                />
                            ))}
                        </div>

                        <Button
                            onClick={() => handleStartGame(selection)}
                            variant="secondary"
                            className="font-titre rounded-full px-6 py-6 text-xl transition-all hover:scale-105"
                        >
                            <Play className="mr-2 h-6 w-6" fill="currentColor" />
                            SOLO ({selection.length})
                        </Button>

                        {user && (
                            <Button
                                onClick={() => handleCreateOnline(selection)}
                                disabled={isCreatingMatch}
                                className="bg-secondary hover:bg-secondary/80 text-secondary-foreground font-titre rounded-full px-8 py-6 text-xl shadow-[0_0_30px_rgba(64,201,255,0.5)] transition-all hover:scale-105"
                            >
                                {isCreatingMatch ? (
                                    <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                                ) : (
                                    <Users className="mr-2 h-6 w-6" />
                                )}
                                EN LIGNE
                            </Button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
