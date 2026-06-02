import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
    ArrowLeft,
    Play,
    Loader2,
    SkipForward,
    CheckCircle2,
    XCircle,
    Heart,
    Timer,
    Swords,
    Eye,
    Trophy,
    Crown,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
    subscribeToMatch,
    updateMatchScore,
    abandonMatch,
    setPlayerFinished,
    setRematchId,
    createMatch,
    joinMatch,
    forceFinishMatch,
} from '@/lib/multiplayer';
import { getArtistTopTracks } from '@/utils/api';
import { MultiplayerMatch, Song } from '@/types';
import { useBlindTestAudio } from '@/hooks/useBlindTestAudio';
import { useBlindTestGame } from '@/hooks/useBlindTestGame';
import SharedSearch from '@/components/shared/SharedSearch';

export default function MultiplayerGameScreen() {
    const { matchId } = useParams<{ matchId: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [match, setMatch] = useState<MultiplayerMatch | null>(null);
    // 1. On récupère la progression stockée, sinon on commence à 0
    const [currentRoundIndex, setCurrentRoundIndex] = useState(() => {
        const saved = sessionStorage.getItem(`match_${matchId}_round`);
        return saved ? parseInt(saved, 10) : 0;
    });

    // 2. On sauvegarde la progression à chaque changement de piste
    useEffect(() => {
        if (matchId) {
            sessionStorage.setItem(`match_${matchId}_round`, currentRoundIndex.toString());
        }
    }, [currentRoundIndex, matchId]);
    const [showEndScreen, setShowEndScreen] = useState(false);

    const [isCreatingRematch, setIsCreatingRematch] = useState(false);
    const [isJoiningRematch, setIsJoiningRematch] = useState(false);
    const [transitionTimer, setTransitionTimer] = useState<number | null>(null);

    const hasAutoPlayed = useRef(false);
    const hasBroadcastedScore = useRef(false);

    // 1. Initialisation et Realtime
    useEffect(() => {
        if (!matchId) return;

        const fetchMatch = async () => {
            const { data } = await supabase
                .from('multiplayer_matches')
                .select('*')
                .eq('id', matchId)
                .single();
            if (data) setMatch(data as MultiplayerMatch);
        };
        fetchMatch();

        const unsubscribe = subscribeToMatch(matchId, (updatedMatch) => {
            setMatch((prev) => {
                if (!prev) return updatedMatch;
                return {
                    ...prev,
                    ...updatedMatch,
                    playlist: updatedMatch.playlist || prev.playlist,
                    artists_selection: updatedMatch.artists_selection || prev.artists_selection,
                };
            });
        });

        return () => unsubscribe();
    }, [matchId]);

    // Variables dérivées (Qui suis-je dans ce Battle Royale ?)
    const playersList = match ? Object.values(match.players) : [];
    const isPlayer = user && match ? !!match.players[user.id] : false;
    const isSpectator = !isPlayer; // Si je ne suis pas dans le JSON, je suis spectateur !

    // Le Classement actuel
    const sortedPlayers = [...playersList].sort((a, b) => b.score - a.score);
    const topPlayer = sortedPlayers.length > 0 ? sortedPlayers[0] : null;

    // Statuts de l'écran
    const isGameCompletelyFinished = match?.status === 'finished';
    const isWaitingForOthers = isPlayer && showEndScreen && !isGameCompletelyFinished;

    // Force l'affichage de l'écran de fin si le serveur déclare la partie terminée
    useEffect(() => {
        if (isGameCompletelyFinished && !showEndScreen) {
            setShowEndScreen(true);
        }
    }, [isGameCompletelyFinished, showEndScreen]);

    // 👉 NOUVEAU : LE TIMEOUT DE 5 MINUTES
    useEffect(() => {
        if (!match || match.status !== 'playing' || !match.started_at) return;

        const checkTimeout = () => {
            const startTime = new Date(match.started_at!).getTime();
            const now = new Date().getTime();
            const timeoutMs = 15 * 60 * 1000; // 5 minutes en millisecondes

            if (now - startTime > timeoutMs) {
                // Le temps imparti est écoulé, on force la fin !
                forceFinishMatch(match.id);
            }
        };

        // On vérifie immédiatement, puis on revérifie toutes les 10 secondes
        checkTimeout();
        const interval = setInterval(checkTimeout, 10000);

        return () => clearInterval(interval);
    }, [match?.status, match?.started_at, match?.id]);

    const currentSong =
        match && match.playlist && match.playlist[currentRoundIndex]
            ? (match.playlist[currentRoundIndex] as Song)
            : null;
    const { isReady, isPlaying, playSnippet, hasError } = useBlindTestAudio(
        currentSong?.preview || null
    );

    const handleQuitMatch = async () => {
        const confirmQuit = window.confirm(
            'Veux-tu vraiment quitter ? Si la partie est en cours, ce sera un abandon.'
        );
        if (confirmQuit && match && user) {
            if (isPlayer && !showEndScreen) await abandonMatch(match.id, user.id);
            navigate('/mode/blindtest');
        }
    };

    useEffect(() => {
        if (!matchId || isSpectator || showEndScreen) return;
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
        };
        const handleUnload = () => {
            abandonMatch(matchId, user!.id);
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('unload', handleUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('unload', handleUnload);
        };
    }, [matchId, isSpectator, showEndScreen, user]);

    const {
        lives,
        // On a supprimé 'score' d'ici car on utilise celui du JSON !
        timeLeft,
        roundStatus,
        hintsUsed,
        currentDurationMs,
        useHint,
        submitGuess,
        resetRound,
        isGameOver,
    } = useBlindTestGame(`match_${matchId}`);

    // ⚡ ENVOI DU SCORE EN TEMPS RÉEL (Protégé contre le F5)
    useEffect(() => {
        if (
            roundStatus !== 'playing' &&
            user &&
            match &&
            isPlayer &&
            !hasBroadcastedScore.current
        ) {
            hasBroadcastedScore.current = true;

            // On calcule uniquement les points gagnés durant CETTE manche
            const pointsEarned = roundStatus === 'won' ? 500 - hintsUsed * 50 : 0;
            // On récupère le score total sauvegardé dans la base de données
            const currentDbScore = match.players[user.id]?.score || 0;

            // On additionne le tout !
            updateMatchScore(match.id, user.id, currentDbScore + pointsEarned);
        }
    }, [roundStatus, hintsUsed, user, match, isPlayer]);

    // 🤖 L'Auto-play protégé des spectateurs
    useEffect(() => {
        if (
            isReady &&
            !hasError &&
            roundStatus === 'playing' &&
            !hasAutoPlayed.current &&
            isPlayer &&
            !showEndScreen
        ) {
            hasAutoPlayed.current = true;
            playSnippet(1500);
        }
    }, [isReady, hasError, roundStatus, playSnippet, isPlayer, showEndScreen]);

    const handleHintClick = () => {
        useHint();
        playSnippet(currentDurationMs + 500);
    };
    const handleGuess = (selectedSong: Song) => {
        if (!currentSong) return;
        const isCorrect =
            selectedSong.id.toString() === currentSong.id.toString() ||
            selectedSong.title.toLowerCase().trim() === currentSong.title.toLowerCase().trim();
        submitGuess(isCorrect);
    };

    const handleNextRound = useCallback(() => {
        hasAutoPlayed.current = false;
        hasBroadcastedScore.current = false;
        resetRound();

        if (isGameOver || !match || currentRoundIndex >= match.playlist.length - 1) {
            setShowEndScreen(true);
            if (user && match && isPlayer) {
                setPlayerFinished(match.id, user.id); // On se déclare comme ayant fini !
            }
        } else {
            setCurrentRoundIndex((prev) => prev + 1);
        }
    }, [isGameOver, match, currentRoundIndex, resetRound, user, isPlayer]);

    useEffect(() => {
        if (roundStatus !== 'playing') setTransitionTimer(5);
        else setTransitionTimer(null);
    }, [roundStatus]);

    const handleNextRoundRef = useRef(handleNextRound);
    useEffect(() => {
        handleNextRoundRef.current = handleNextRound;
    }, [handleNextRound]);

    useEffect(() => {
        if (transitionTimer === null) return;
        if (transitionTimer > 0) {
            const timeout = setTimeout(() => setTransitionTimer((prev) => prev! - 1), 1000);
            return () => clearTimeout(timeout);
        } else if (transitionTimer === 0) {
            // 👉 Appel via la référence, ne dépend plus des mises à jour Realtime !
            handleNextRoundRef.current();
        }
    }, [transitionTimer]);

    // 👉 ACTIONS DE REVANCHE BATTLE ROYALE
    // 👉 LOGIQUE DE REVANCHE BATTLE ROYALE SÉCURISÉE
    const handleCreateRematch = async () => {
        if (!match || !user) return;
        setIsCreatingRematch(true);
        try {
            // 1. Recréer la playlist via l'API
            const artistIds = match.artists_selection.map((a: any) => a.data.id);
            const tracksArrays = await Promise.all(
                artistIds.map((id) => getArtistTopTracks(id, 50))
            );
            const validTracks = tracksArrays
                .flat()
                .filter((track) => track.preview && track.preview.trim() !== '');
            if (validTracks.length === 0) {
                alert("Erreur de régénération avec l'API Deezer.");
                return;
            }

            // 2. On fige le mélange dans une variable CONSTANTE pour qu'elle soit identique
            const freshShuffledPlaylist = validTracks.sort(() => Math.random() - 0.5);

            let hostUsername = 'Joueur Inconnu';
            try {
                const { data } = await supabase
                    .from('profiles')
                    .select('username')
                    .eq('id', user.id)
                    .single();
                if (data?.username) hostUsername = data.username;
            } catch (e) {}

            // 3. On envoie cette playlist figée à Supabase
            const newMatchId = await createMatch(
                user.id,
                hostUsername,
                freshShuffledPlaylist, // 👈 Playlist identique envoyée au serveur
                match.artists_selection
            );

            if (newMatchId) {
                await setRematchId(match.id, newMatchId);
                navigate(`/mode/blindtest/multi/${newMatchId}`);
            }
        } catch (err) {
            console.error('Erreur Revanche:', err);
        } finally {
            setIsCreatingRematch(false);
        }
    };

    const handleJoinRematch = async () => {
        if (!match?.rematch_id || !user) return;
        setIsJoiningRematch(true);

        let guestUsername = 'Joueur Inconnu';
        try {
            const { data } = await supabase
                .from('profiles')
                .select('username')
                .eq('id', user.id)
                .single();
            if (data?.username) guestUsername = data.username;
        } catch (e) {}

        const success = await joinMatch(match.rematch_id, user.id, guestUsername);
        if (success) navigate(`/mode/blindtest/multi/${match.rematch_id}`);
        else setIsJoiningRematch(false);
    };

    if (!match) {
        return (
            <div className="bg-background flex min-h-screen items-center justify-center p-6">
                <Loader2 className="text-secondary mb-6 h-12 w-12 animate-spin" />
            </div>
        );
    }

    // =========================================================================
    // 📺 VUE SPECTATEUR / CLASSEMENT FINAL
    // =========================================================================
    if (isGameCompletelyFinished || isSpectator || isWaitingForOthers) {
        return (
            <div className="bg-background relative flex min-h-screen flex-col items-center p-6 pt-24">
                <Button
                    variant="ghost"
                    onClick={handleQuitMatch}
                    className="font-texte absolute top-6 left-6"
                >
                    <ArrowLeft className="mr-2 h-5 w-5" /> Quitter
                </Button>

                <div className="animate-in zoom-in-95 flex w-full max-w-2xl flex-col items-center rounded-3xl border border-white/10 bg-black/40 p-8 shadow-2xl backdrop-blur-md duration-500">
                    {isGameCompletelyFinished ? (
                        <>
                            <Trophy className="mb-6 h-20 w-20 text-[#d4af37] drop-shadow-[0_0_30px_rgba(212,175,55,0.6)]" />
                            <h2 className="font-titre mb-2 text-5xl text-white">
                                CLASSEMENT FINAL
                            </h2>
                        </>
                    ) : (
                        <>
                            <Eye className="text-secondary mb-6 h-20 w-20 animate-pulse drop-shadow-[0_0_30px_rgba(64,201,255,0.6)]" />
                            <h2 className="font-titre mb-2 text-4xl text-white md:text-5xl">
                                {isSpectator ? 'MODE SPECTATEUR' : 'EN ATTENTE...'}
                            </h2>
                            <p className="font-texte mb-8 text-center tracking-widest text-white/50 uppercase">
                                La partie est toujours en cours
                            </p>
                        </>
                    )}

                    {/* LEADERBOARD EN DIRECT */}
                    <div className="mt-4 mb-8 flex w-full flex-col gap-3">
                        {sortedPlayers.map((p, index) => (
                            <div
                                key={p.id}
                                className={`flex items-center justify-between rounded-xl border p-4 ${p.id === user?.id ? 'bg-secondary/20 border-secondary' : 'border-white/10 bg-white/5'}`}
                            >
                                <div className="flex items-center gap-4">
                                    <span className="font-titre w-8 text-2xl text-white/50">
                                        #{index + 1}
                                    </span>
                                    <span className="font-titre max-w-[150px] truncate text-xl text-white md:max-w-[300px]">
                                        {p.username}
                                    </span>
                                    <div className="flex gap-2">
                                        {p.has_finished && (
                                            <span className="text-xl" title="A terminé">
                                                🏁
                                            </span>
                                        )}
                                        {p.has_abandoned && (
                                            <span
                                                className="text-xl opacity-50 grayscale"
                                                title="A quitté"
                                            >
                                                ❌
                                            </span>
                                        )}
                                        {index === 0 && p.score > 0 && (
                                            <span className="text-xl">👑</span>
                                        )}
                                    </div>
                                </div>
                                <span className="font-titre text-secondary shrink-0 text-2xl">
                                    {p.score} pts
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* BOUTONS REJOUER (Actifs dès qu'une personne a fini) */}
                    {(isGameCompletelyFinished || sortedPlayers.some((p) => p.has_finished)) &&
                        !isSpectator && (
                            <div className="animate-in fade-in flex w-full flex-col gap-3">
                                {match.rematch_id ? (
                                    <Button
                                        onClick={handleJoinRematch}
                                        disabled={isJoiningRematch}
                                        className="font-texte w-full rounded-full bg-green-500 py-6 text-lg text-white shadow-[0_0_25px_rgba(34,197,94,0.4)] transition-all hover:scale-105 hover:bg-green-600"
                                    >
                                        {isJoiningRematch ? (
                                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                        ) : (
                                            <Swords className="mr-2 h-5 w-5" />
                                        )}
                                        Rejoindre la nouvelle partie !
                                    </Button>
                                ) : (
                                    <Button
                                        onClick={handleCreateRematch}
                                        disabled={isCreatingRematch}
                                        className="font-texte bg-secondary hover:bg-secondary/80 w-full rounded-full py-6 text-lg text-black shadow-[0_0_20px_rgba(64,201,255,0.2)] transition-all hover:scale-105"
                                    >
                                        {isCreatingRematch ? (
                                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                        ) : (
                                            <Swords className="mr-2 h-5 w-5" />
                                        )}
                                        Relancer avec ces artistes
                                    </Button>
                                )}
                            </div>
                        )}
                </div>
            </div>
        );
    }

    // =========================================================================
    // 🎮 VUE JEU ACTIF
    // =========================================================================
    return (
        <div className="bg-background text-foreground relative flex min-h-screen flex-col items-center p-6 pt-24">
            {/* HUD */}
            <div className="absolute top-6 right-6 left-6 z-50 flex items-start justify-between">
                <Button variant="ghost" onClick={handleQuitMatch} className="font-texte shrink-0">
                    <ArrowLeft className="mr-2 h-5 w-5" /> Quitter
                </Button>

                <div className="flex gap-4 md:gap-6">
                    {/* 👑 1er de la partie */}
                    {topPlayer && topPlayer.id !== user?.id && topPlayer.score > 0 && (
                        <div className="flex hidden flex-col items-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 sm:flex md:px-4">
                            <span className="font-texte text-secondary flex items-center gap-1 text-[10px] tracking-widest uppercase">
                                <Crown className="h-3 w-3" /> 1er : {topPlayer.username}
                            </span>
                            <div className="font-titre text-secondary text-xl">
                                {topPlayer.score} pts
                            </div>
                        </div>
                    )}

                    {/* Ton Score et Vies */}
                    <div className="flex flex-col items-end gap-2">
                        <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((life) => (
                                <Heart
                                    key={life}
                                    className={`h-5 w-5 md:h-6 md:w-6 ${life <= lives ? 'text-destructive fill-destructive drop-shadow-[0_0_8px_rgba(255,42,95,0.8)]' : 'text-white/20'}`}
                                />
                            ))}
                        </div>
                        <div className="font-titre text-2xl text-white drop-shadow-md">
                            {user && match?.players[user.id] ? match.players[user.id].score : 0}{' '}
                            <span className="text-sm text-white/50">pts</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* EN-TÊTE FIXE : Compteur Audio et Temps */}
            <div className="mb-6 flex w-full shrink-0 flex-col items-center">
                <div
                    className={`font-titre mb-2 flex items-center gap-4 text-6xl md:text-7xl ${timeLeft <= 5 && roundStatus === 'playing' ? 'animate-pulse text-orange-500' : 'text-destructive drop-shadow-[0_0_20px_rgba(255,42,95,0.5)]'}`}
                >
                    <Timer className="h-12 w-12 md:h-16 md:w-16" /> {timeLeft}s
                </div>
                <p className="font-texte mb-8 text-sm tracking-widest text-white/50 uppercase">
                    Piste {currentRoundIndex + 1} / {match.playlist.length}
                </p>

                <div className="relative mb-4">
                    {isPlaying && (
                        <div className="border-destructive absolute -inset-4 animate-ping rounded-full border-2 opacity-50" />
                    )}
                    <Button
                        onClick={() =>
                            hasError ? handleNextRound() : playSnippet(currentDurationMs)
                        }
                        disabled={(!isReady && !hasError) || isPlaying || roundStatus !== 'playing'}
                        className={`h-28 w-28 rounded-full md:h-32 md:w-32 ${hasError ? 'bg-orange-500 hover:bg-orange-600' : 'bg-destructive hover:scale-105'}`}
                    >
                        {hasError ? (
                            <SkipForward className="h-10 w-10 text-white" />
                        ) : !isReady ? (
                            <Loader2 className="h-10 w-10 animate-spin text-white" />
                        ) : (
                            <Play className="ml-2 h-12 w-12 text-white" fill="currentColor" />
                        )}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleHintClick}
                        disabled={
                            hintsUsed >= 5 || roundStatus !== 'playing' || hasError || isPlaying
                        }
                        className="absolute -top-3 -right-3 h-10 w-10 rounded-full border-white/20 bg-white/5 p-0 text-white shadow-lg backdrop-blur-sm transition-all hover:scale-110"
                    >
                        <span className="font-texte text-xs font-bold">+0.5s</span>
                    </Button>
                </div>
            </div>

            {/* ZONE INTERACTIVE */}
            <div className="flex w-full max-w-3xl flex-1 flex-col items-center">
                {roundStatus === 'playing' ? (
                    <div className="animate-in fade-in w-full duration-500">
                        <SharedSearch
                            allowedTabs={['songs']}
                            defaultTab="songs"
                            maxResults={1}
                            disableTrending={true}
                            disablePagination={true}
                            renderSongCard={(song) => (
                                <div
                                    onClick={() => handleGuess(song)}
                                    className="mx-auto flex w-full max-w-sm cursor-pointer flex-col items-center gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl transition-all hover:scale-105 hover:bg-white/10"
                                >
                                    <img
                                        src={song.album.cover_xl}
                                        alt={song.title}
                                        className="h-40 w-40 rounded-2xl object-cover shadow-lg"
                                    />
                                    <div className="w-full px-2 text-center">
                                        <h3 className="font-titre line-clamp-1 text-xl text-white">
                                            {song.title}
                                        </h3>
                                        <p className="font-texte text-white/50">
                                            {song.artist.name}
                                        </p>
                                    </div>
                                    <Button
                                        size="lg"
                                        variant="secondary"
                                        className="font-texte w-full rounded-full bg-white text-black"
                                    >
                                        Valider cette réponse
                                    </Button>
                                </div>
                            )}
                        />
                    </div>
                ) : (
                    <div className="animate-in zoom-in-95 flex w-full max-w-md flex-col items-center rounded-3xl border border-white/10 bg-black/40 p-8 backdrop-blur-md">
                        {roundStatus === 'won' ? (
                            <CheckCircle2 className="text-secondary mb-4 h-20 w-20 drop-shadow-[0_0_15px_rgba(64,201,255,0.5)]" />
                        ) : (
                            <XCircle className="text-destructive mb-4 h-20 w-20" />
                        )}
                        <h2
                            className={`font-titre mb-2 text-center text-4xl ${roundStatus === 'won' ? 'text-secondary' : 'text-destructive'}`}
                        >
                            {roundStatus === 'won'
                                ? 'BIEN JOUÉ !'
                                : timeLeft === 0
                                  ? 'TEMPS ÉCOULÉ !'
                                  : 'RATÉ !'}
                        </h2>
                        {currentSong && (
                            <>
                                <img
                                    src={currentSong.album.cover_xl}
                                    alt="Cover"
                                    className={`mb-6 h-40 w-40 rounded-xl object-cover shadow-2xl ${roundStatus === 'lost' ? 'opacity-50 grayscale' : ''}`}
                                />
                                <p className="font-titre mb-1 text-center text-2xl text-white">
                                    {currentSong.title}
                                </p>
                                <p className="font-texte mb-8 text-center text-lg text-white/50">
                                    {currentSong.artist.name}
                                </p>
                            </>
                        )}
                        <Button
                            disabled
                            className="font-texte h-14 w-full cursor-wait rounded-full bg-white/20 text-lg text-white shadow-lg transition-all"
                        >
                            {isGameOver || currentRoundIndex >= (match?.playlist.length || 1) - 1
                                ? 'Score final'
                                : 'Piste suivante'}{' '}
                            dans {transitionTimer}s...
                            <Timer className="ml-2 h-5 w-5 animate-pulse" />
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
