import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { createMatch } from '@/lib/multiplayer';
import { buildFillyricsOnlinePlaylist } from '@/lib/fillyricsOnline';
import { getRecentFillyricsSessions, RecentGame } from '@/lib/history';
import {
    DEFAULT_FILLYRICS_SETTINGS,
    describeFillyricsSettings,
    DIFFICULTY_LABELS,
    FillyricsDifficulty,
    FillyricsSettings,
    parseFillyricsSettings,
} from '@/lib/gameSettings';
import { getDifficulty, getRules } from '@/features/fillyrics/contracts';
import ArtistLobby, { SelectionItem } from '@/components/lobby/ArtistLobby';
import OptionGroup from '@/components/lobby/OptionGroup';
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

export type { SelectionItem };

const describeRules = (difficulty: FillyricsDifficulty): string => {
    const rules = getRules(difficulty);
    const first = getDifficulty(0, difficulty);
    const last = getDifficulty(Number.MAX_SAFE_INTEGER, difficulty);
    const regain =
        rules.regainStreak === null
            ? 'un contrat perdu ne revient jamais'
            : `un contrat regagné tous les ${rules.regainStreak} points de série`;
    return [
        `${rules.maxContracts} contrats`,
        `${rules.intactTime} s par manche (${rules.damagedTime} s si abîmé)`,
        `manche 1 : ${first.targetWordCount} mots à ${first.thresholdPercent} %`,
        `jusqu'à ${last.targetWordCount} mots à ${last.thresholdPercent} %`,
        regain,
        `${rules.skips} passe${rules.skips > 1 ? 's' : ''} par choix de chanson`,
    ].join(' · ');
};

export default function FillyricsLobbyScreen() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const [settings, setSettings] = useState<FillyricsSettings>(DEFAULT_FILLYRICS_SETTINGS);

    const [recentGames, setRecentGames] = useState<RecentGame[]>([]);
    const [isLoadingRecent, setIsLoadingRecent] = useState(true);
    const [isCreatingMatch, setIsCreatingMatch] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const { favorites, isLoadingFavs } = useFavorites();
    const favoriteArtistsCount = favorites.filter((f) => f.item_type === 'artist').length;
    const [isFavModalOpen, setIsFavModalOpen] = useState(false);

    const handleCreateOnline = async (
        finalSelection: SelectionItem[],
        matchSettings: FillyricsSettings
    ) => {
        if (!user || finalSelection.length === 0) return;
        setIsCreatingMatch(true);
        try {
            const songs = await buildFillyricsOnlinePlaylist(
                finalSelection.map((s) => s.data.id),
                matchSettings.songCount
            );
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
                'fill',
                matchSettings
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

    const handleStartGame = (finalSelection: SelectionItem[], gameSettings: FillyricsSettings) => {
        navigate('/mode/fillyrics/play', {
            state: { selection: finalSelection, settings: gameSettings },
        });
    };

    const handleLaunchPourToi = () => {
        if (isLoadingFavs) return;
        if (favoriteArtistsCount < 5) {
            setIsFavModalOpen(true);
        } else {
            handleStartGame([], settings);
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
        <ArtistLobby<FillyricsSettings>
            title="FILLyrics"
            cardKeyPrefix="fill"
            recentGames={recentGames}
            isLoadingRecent={isLoadingRecent}
            parseSettings={parseFillyricsSettings}
            describeSettings={describeFillyricsSettings}
            onSolo={(sel, s) => handleStartGame(sel, s ?? settings)}
            onOnline={(sel, s) => handleCreateOnline(sel, s ?? settings)}
            isCreatingMatch={isCreatingMatch}
            onPourToi={handleLaunchPourToi}
            options={
                <div className="flex flex-col gap-4">
                    <div className="flex flex-col items-center justify-center gap-6 md:flex-row md:items-start md:justify-start md:gap-12">
                        <OptionGroup
                            label="Difficulté"
                            value={settings.difficulty}
                            options={(Object.keys(DIFFICULTY_LABELS) as FillyricsDifficulty[]).map(
                                (d) => ({ value: d, label: DIFFICULTY_LABELS[d] })
                            )}
                            onChange={(difficulty) =>
                                setSettings((prev) => ({ ...prev, difficulty }))
                            }
                        />
                        <OptionGroup
                            label="Titres (en ligne uniquement)"
                            hint="Ne limite pas le solo."
                            value={settings.songCount}
                            options={[5, 10, 15].map((n) => ({ value: n, label: String(n) }))}
                            onChange={(songCount) =>
                                setSettings((prev) => ({
                                    ...prev,
                                    songCount: songCount as FillyricsSettings['songCount'],
                                }))
                            }
                        />
                    </div>
                    <p className="font-texte text-center text-sm text-white/60 md:text-left">
                        {describeRules(settings.difficulty)}
                    </p>
                </div>
            }
        >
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
        </ArtistLobby>
    );
}
