import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Play, Loader2, CheckCircle2, XCircle, Heart, Timer, Crown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import SharedSearch from '@/components/shared/SharedSearch';

// 👉 IMPORTS DE NOTRE NOUVELLE ARCHITECTURE
import { useMultiplayerGame } from '@/hooks/useMultiplayerGame';
import MultiplayerEndScreen from '@/components/multiplayer/MultiplayerEndScreen';

export default function MultiplayerGameScreen() {
    const { matchId } = useParams<{ matchId: string }>();
    const { user } = useAuth();

    // 🔥 On appelle notre "Cerveau" !
    const { state, derived, audio, actions } = useMultiplayerGame(matchId, user);

    if (!state.match) {
        return (
            <div className="bg-background flex min-h-screen items-center justify-center p-6">
                <Loader2 className="text-secondary mb-6 h-12 w-12 animate-spin" />
            </div>
        );
    }

    // Si on est à la fin du jeu ou spectateur en attente
    const isWaitingForOthers =
        derived.isPlayer && state.showEndScreen && state.match.status !== 'finished';
    if (state.match.status === 'finished' || derived.isSpectator || isWaitingForOthers) {
        return (
            <MultiplayerEndScreen
                match={state.match}
                user={user}
                sortedPlayers={derived.sortedPlayers}
                isSpectator={derived.isSpectator}
                isCreatingRematch={state.isCreatingRematch}
                isJoiningRematch={state.isJoiningRematch}
                onQuit={actions.handleQuitMatch}
                onJoinRematch={actions.handleJoinRematch}
                onCreateRematch={actions.handleCreateRematch}
            />
        );
    }

    // =========================================================================
    // 🎮 VUE JEU ACTIF
    // =========================================================================
    return (
        <div className="bg-background text-foreground relative flex min-h-screen flex-col items-center p-6 pt-24">
            {/* HUD */}
            <div className="absolute top-6 right-6 left-6 z-50 flex items-start justify-between">
                <Button
                    variant="ghost"
                    onClick={actions.handleQuitMatch}
                    className="font-texte shrink-0"
                >
                    <ArrowLeft className="mr-2 h-5 w-5" /> Quitter
                </Button>

                <div className="flex gap-4 md:gap-6">
                    {/* 👑 1er de la partie */}
                    {derived.topPlayer &&
                        derived.topPlayer.id !== user?.id &&
                        derived.topPlayer.score > 0 && (
                            <div className="flex hidden flex-col items-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 sm:flex md:px-4">
                                <span className="font-texte text-secondary flex items-center gap-1 text-[10px] tracking-widest uppercase">
                                    <Crown className="h-3 w-3" /> 1er : {derived.topPlayer.username}
                                </span>
                                <div className="font-titre text-secondary text-xl">
                                    {derived.topPlayer.score} pts
                                </div>
                            </div>
                        )}

                    {/* Vies et Score */}
                    <div className="flex flex-col items-end gap-2">
                        <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((life) => (
                                <Heart
                                    key={life}
                                    className={`h-5 w-5 md:h-6 md:w-6 ${life <= state.lives ? 'text-destructive fill-destructive drop-shadow-[0_0_8px_rgba(255,42,95,0.8)]' : 'text-white/20'}`}
                                />
                            ))}
                        </div>
                        <div className="font-titre text-2xl text-white drop-shadow-md">
                            {user && state.match.players[user.id]
                                ? state.match.players[user.id].score
                                : 0}{' '}
                            <span className="text-sm text-white/50">pts</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* EN-TÊTE FIXE : Compteur Audio et Temps */}
            <div className="mb-6 flex w-full shrink-0 flex-col items-center">
                <div
                    className={`font-titre mb-2 flex items-center gap-4 text-6xl md:text-7xl ${state.timeLeft <= 5 && state.match.sync_round_status === 'playing' ? 'animate-pulse text-orange-500' : 'text-destructive drop-shadow-[0_0_20px_rgba(255,42,95,0.5)]'}`}
                >
                    <Timer className="h-12 w-12 md:h-16 md:w-16" /> {state.timeLeft}s
                </div>
                <p className="font-texte mb-8 text-sm tracking-widest text-white/50 uppercase">
                    Piste {derived.currentRoundIndex + 1} / {state.match.playlist.length}
                </p>

                <div className="relative mb-4">
                    {audio.isPlaying && (
                        <div className="border-destructive absolute -inset-4 animate-ping rounded-full border-2 opacity-50" />
                    )}
                    <Button
                        onClick={() => audio.playSnippet(state.currentDurationMs)}
                        disabled={
                            (!audio.isReady && !audio.hasError) ||
                            audio.isPlaying ||
                            state.match.sync_round_status !== 'playing' ||
                            audio.hasError
                        }
                        className={`h-28 w-28 rounded-full md:h-32 md:w-32 ${audio.hasError ? 'cursor-not-allowed bg-orange-500 opacity-80' : 'bg-destructive hover:scale-105'}`}
                    >
                        {/* 👉 On remplace le SkipForward trompeur par une croix (XCircle) */}
                        {audio.hasError ? (
                            <XCircle className="h-10 w-10 text-white" />
                        ) : !audio.isReady ? (
                            <Loader2 className="h-10 w-10 animate-spin text-white" />
                        ) : (
                            <Play className="ml-2 h-12 w-12 text-white" fill="currentColor" />
                        )}
                    </Button>
                    {derived.effectiveLives > 0 && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={actions.handleHintClick}
                            disabled={
                                state.hintsUsed >= 5 ||
                                state.match.sync_round_status !== 'playing' ||
                                audio.hasError ||
                                audio.isPlaying
                            }
                            className="absolute -top-3 -right-3 h-10 w-10 rounded-full border-white/20 bg-white/5 p-0 text-white shadow-lg backdrop-blur-sm transition-all hover:scale-110"
                        >
                            <span className="font-texte text-xs font-bold">+0.5s</span>
                        </Button>
                    )}
                </div>
            </div>

            {/* ZONE INTERACTIVE */}
            <div className="flex w-full max-w-3xl flex-1 flex-col items-center">
                {state.match.sync_round_status === 'playing' ? (
                    state.localGuessStatus === 'idle' && derived.effectiveLives > 0 ? (
                        <div className="animate-in fade-in w-full duration-500">
                            <SharedSearch
                                allowedTabs={['songs']}
                                defaultTab="songs"
                                maxResults={1}
                                disableTrending={true}
                                disablePagination={true}
                                renderSongCard={(song) => (
                                    <div
                                        onClick={() => actions.handleGuess(song)}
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
                        <div className="animate-in zoom-in-95 flex w-full max-w-md flex-col items-center rounded-3xl border border-white/10 bg-black/40 p-6 backdrop-blur-md">
                            <div className="mb-2 flex items-center gap-4">
                                <Loader2 className="text-secondary h-8 w-8 animate-spin drop-shadow-[0_0_15px_rgba(64,201,255,0.5)]" />
                                <h2
                                    className={`font-titre text-3xl ${state.localGuessStatus === 'won' ? 'text-secondary' : state.localGuessStatus === 'lost' ? 'text-destructive' : 'text-white'}`}
                                >
                                    {derived.effectiveLives === 0
                                        ? 'SPECTATEUR'
                                        : state.localGuessStatus === 'won'
                                          ? 'VALIDÉ !'
                                          : 'FAUX !'}
                                </h2>
                            </div>
                            <p className="font-texte text-center text-sm text-white/50">
                                En attente des autres joueurs...
                            </p>

                            {/* 👉 LEADERBOARD TOP 5 (ATTENTE) */}
                            <div className="mt-6 w-full rounded-2xl border border-white/5 bg-black/20 p-4">
                                <h3 className="font-texte mb-3 text-center text-xs tracking-widest text-white/50 uppercase">
                                    Top 5 en direct
                                </h3>
                                <div className="flex flex-col gap-2">
                                    {derived.sortedPlayers.slice(0, 5).map((p, i) => (
                                        <div
                                            key={p.id}
                                            className={`flex items-center justify-between rounded-lg border px-4 py-2 ${p.id === user?.id ? 'bg-secondary/20 border-secondary' : 'border-transparent bg-white/5'}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="font-titre text-white/40">
                                                    #{i + 1}
                                                </span>
                                                <span className="font-titre max-w-[120px] truncate text-white">
                                                    {p.username}
                                                </span>
                                            </div>
                                            <span className="font-titre text-secondary">
                                                {p.score} pts
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )
                ) : (
                    <div className="animate-in zoom-in-95 flex w-full max-w-md flex-col items-center rounded-3xl border border-white/10 bg-black/40 p-6 backdrop-blur-md">
                        <div className="mb-4 flex items-center gap-4">
                            {state.localGuessStatus === 'won' ? (
                                <CheckCircle2 className="text-secondary h-10 w-10 drop-shadow-[0_0_15px_rgba(64,201,255,0.5)]" />
                            ) : (
                                <XCircle className="text-destructive h-10 w-10" />
                            )}
                            <h2
                                className={`font-titre text-3xl ${state.localGuessStatus === 'won' ? 'text-secondary' : 'text-destructive'}`}
                            >
                                {derived.effectiveLives === 0
                                    ? 'RÉPONSE :'
                                    : state.localGuessStatus === 'won'
                                      ? 'BIEN JOUÉ !'
                                      : 'RATÉ !'}
                            </h2>
                        </div>

                        {/* 👉 AFFICHAGE COMPACT DE LA RÉPONSE */}
                        {derived.currentSong && (
                            <div className="mb-6 flex w-full items-center gap-4 rounded-xl bg-white/5 p-3">
                                <img
                                    src={derived.currentSong.album.cover_xl}
                                    alt="Cover"
                                    className={`h-16 w-16 rounded-lg object-cover shadow-lg ${state.localGuessStatus === 'lost' ? 'opacity-50 grayscale' : ''}`}
                                />
                                <div className="flex flex-col overflow-hidden text-left">
                                    <p className="font-titre truncate text-lg text-white">
                                        {derived.currentSong.title}
                                    </p>
                                    <p className="font-texte truncate text-sm text-white/50">
                                        {derived.currentSong.artist.name}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* 👉 LEADERBOARD TOP 5 (TRANSITION) */}
                        <div className="mb-6 w-full rounded-2xl border border-white/5 bg-black/20 p-4">
                            <h3 className="font-texte mb-3 text-center text-xs tracking-widest text-white/50 uppercase">
                                Top 5 en direct
                            </h3>
                            <div className="flex flex-col gap-2">
                                {derived.sortedPlayers.slice(0, 5).map((p, i) => (
                                    <div
                                        key={p.id}
                                        className={`flex items-center justify-between rounded-lg border px-4 py-2 ${p.id === user?.id ? 'bg-secondary/20 border-secondary' : 'border-transparent bg-white/5'}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="font-titre text-white/40">
                                                #{i + 1}
                                            </span>
                                            <span className="font-titre max-w-[120px] truncate text-white">
                                                {p.username}
                                            </span>
                                        </div>
                                        <span className="font-titre text-secondary">
                                            {p.score} pts
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <Button
                            disabled
                            className="font-texte h-12 w-full cursor-wait rounded-full bg-white/20 text-white shadow-lg transition-all"
                        >
                            Piste suivante dans {state.timeLeft}s...{' '}
                            <Timer className="ml-2 h-4 w-4 animate-pulse" />
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
