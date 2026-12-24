import { ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, Loader2, Play, Sparkles, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { RecentGame } from '@/lib/history';
import SharedSearch from '@/components/shared/SharedSearch';
import ArtistCard from '@/components/shared/ArtistCard';
import { Button } from '@/components/ui/button';
import UserMenuButton from '@/components/layout/UserMenuButton';
import { Artist } from '@/types';

export interface SelectionItem {
    id: string;
    type: 'artist';
    name: string;
    image: string;
    data: Artist;
}

const MAX_ITEMS = 10;

interface ArtistLobbyProps<S> {
    title: string;
    cardKeyPrefix: string;
    options: ReactNode;
    recentGames: RecentGame[];
    isLoadingRecent: boolean;
    parseSettings: (raw: unknown) => S;
    describeSettings: (settings: S) => string;
    onSolo: (selection: SelectionItem[], settings: S | null) => void;
    onOnline: (selection: SelectionItem[], settings: S | null) => void;
    isCreatingMatch: boolean;
    onPourToi?: () => void;
    children?: ReactNode;
}

export default function ArtistLobby<S>({
    title,
    cardKeyPrefix,
    options,
    recentGames,
    isLoadingRecent,
    parseSettings,
    describeSettings,
    onSolo,
    onOnline,
    isCreatingMatch,
    onPourToi,
    children,
}: ArtistLobbyProps<S>) {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [selection, setSelection] = useState<SelectionItem[]>([]);

    const toggleSelection = (item: Artist) => {
        const itemId = item.id.toString();
        if (selection.some((s) => s.id === itemId)) {
            setSelection((prev) => prev.filter((s) => s.id !== itemId));
            return;
        }
        if (selection.length >= MAX_ITEMS) return;
        const newItem: SelectionItem = {
            id: itemId,
            type: 'artist',
            name: item.name,
            image: item.picture_xl,
            data: item,
        };
        setSelection((prev) => [newItem, ...prev]);
    };

    return (
        <div className="bg-background text-foreground min-h-screen p-6 pb-48">
            {children}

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
                    {title}
                </h1>
            </header>

            <div className="mx-auto mb-10 w-full max-w-7xl rounded-3xl border border-white/10 bg-white/5 p-5">
                {options}
            </div>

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
                            {recentGames.map((game: RecentGame) => {
                                const gameSettings = parseSettings(game.settings);
                                return (
                                    <div
                                        key={game.id}
                                        className="flex max-w-[320px] min-w-[320px] shrink-0 snap-start flex-col items-center rounded-3xl border border-white/10 bg-white/5 p-5 transition-colors hover:bg-white/10"
                                    >
                                        <div className="mb-4 grid w-full grid-cols-5 justify-items-center gap-2">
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

                                        <p className="font-texte mb-4 text-center text-xs tracking-wider text-white/50 uppercase">
                                            {describeSettings(gameSettings)}
                                        </p>

                                        <div className="flex w-full gap-2">
                                            <Button
                                                variant="secondary"
                                                className="font-texte flex-1 rounded-full transition-transform hover:scale-105"
                                                onClick={() => onSolo(game.artists, gameSettings)}
                                            >
                                                <Play
                                                    className="mr-2 h-4 w-4"
                                                    fill="currentColor"
                                                />{' '}
                                                Solo
                                            </Button>

                                            <Button
                                                onClick={() => onOnline(game.artists, gameSettings)}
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
                                );
                            })}
                        </div>
                    </div>
                )
            )}

            <SharedSearch
                allowedTabs={['artists']}
                defaultTab="artists"
                renderArtistCard={(artist, isFavorite, onToggleFav) => (
                    <ArtistCard
                        key={`${cardKeyPrefix}-artist-${artist.id}`}
                        artist={artist}
                        onClick={(a) => toggleSelection(a)}
                        isFavorite={isFavorite}
                        onToggleFavorite={onToggleFav}
                        isSelected={selection.some((s) => s.id === artist.id.toString())}
                    />
                )}
            />

            <div className="pointer-events-none fixed inset-x-0 bottom-8 z-50 flex justify-center px-3 md:pr-60">
                <div className="animate-in slide-in-from-bottom-10 pointer-events-auto flex max-w-full min-w-0 items-center gap-2 md:gap-4">
                    {selection.length === 0 ? (
                        onPourToi && (
                            <Button
                                onClick={onPourToi}
                                variant="secondary"
                                className="font-titre rounded-full px-8 py-6 text-xl transition-all hover:scale-105"
                            >
                                <Sparkles className="mr-2 h-6 w-6" />
                                POUR TOI
                            </Button>
                        )
                    ) : (
                        <>
                            <div className="flex min-w-0 items-center -space-x-2 overflow-x-auto rounded-full border border-white/10 bg-black/60 p-2 backdrop-blur-xl [-ms-overflow-style:none] [scrollbar-width:none] md:max-w-[40vw] [&::-webkit-scrollbar]:hidden">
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
                                onClick={() => onSolo(selection, null)}
                                variant="secondary"
                                className="font-titre shrink-0 rounded-full px-4 py-5 text-base transition-all hover:scale-105 md:px-6 md:py-6 md:text-xl"
                            >
                                <Play
                                    className="mr-1 h-5 w-5 md:mr-2 md:h-6 md:w-6"
                                    fill="currentColor"
                                />
                                SOLO ({selection.length})
                            </Button>

                            {user && (
                                <Button
                                    onClick={() => onOnline(selection, null)}
                                    disabled={isCreatingMatch}
                                    className="bg-secondary hover:bg-secondary/80 text-secondary-foreground font-titre shrink-0 rounded-full px-4 py-5 text-base shadow-[0_0_30px_rgba(64,201,255,0.5)] transition-all hover:scale-105 md:px-8 md:py-6 md:text-xl"
                                >
                                    {isCreatingMatch ? (
                                        <Loader2 className="mr-1 h-5 w-5 animate-spin md:mr-2 md:h-6 md:w-6" />
                                    ) : (
                                        <Users className="mr-1 h-5 w-5 md:mr-2 md:h-6 md:w-6" />
                                    )}
                                    EN LIGNE
                                </Button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
