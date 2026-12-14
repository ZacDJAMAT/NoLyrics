import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Crown, Loader2, Timer } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useFillyricsMultiplayerGame } from '@/hooks/useFillyricsMultiplayerGame';
import MultiplayerEndScreen from '@/components/multiplayer/MultiplayerEndScreen';
import LyricsGrid from '@/features/allmusic/LyricsGrid';
import FillyricsInlineComposer from '@/features/fillyrics/FillyricsInlineComposer';

export default function FillyricsMultiplayerGameScreen() {
    const { matchId } = useParams<{ matchId: string }>();
    const { user } = useAuth();

    const { state, derived, actions } = useFillyricsMultiplayerGame(matchId, user);

    if (!state.match) {
        return (
            <div className="bg-background flex min-h-screen items-center justify-center p-6">
                <Loader2 className="text-secondary mb-6 h-12 w-12 animate-spin" />
            </div>
        );
    }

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

    const isTransition = state.match.sync_round_status === 'transition';

    return (
        <div className="bg-background text-foreground relative flex min-h-screen flex-col items-center p-6 pt-24">
            <FillyricsInlineComposer
                currentInput={state.currentInput}
                onInputChange={actions.handleInputChange}
                gameStatus={state.gameStatus}
                onTabPress={actions.cycleNextWord}
            />

            <div className="absolute top-6 right-6 left-6 z-50 flex items-start justify-between">
                <Button
                    variant="ghost"
                    onClick={actions.handleQuitMatch}
                    className="font-texte shrink-0"
                >
                    <ArrowLeft className="mr-2 h-5 w-5" /> Quitter
                </Button>

                <div className="flex gap-4 md:gap-6">
                    {derived.topPlayer &&
                        derived.topPlayer.id !== user?.id &&
                        derived.topPlayer.score > 0 && (
                            <div className="hidden flex-col items-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 sm:flex md:px-4">
                                <span className="font-texte text-secondary flex items-center gap-1 text-[10px] tracking-widest uppercase">
                                    <Crown className="h-3 w-3" /> 1er : {derived.topPlayer.username}
                                </span>
                                <div className="font-titre text-secondary text-xl">
                                    {derived.topPlayer.score} pts
                                </div>
                            </div>
                        )}

                    <div className="font-titre text-2xl text-white drop-shadow-md">
                        {user && state.match.players[user.id]
                            ? state.match.players[user.id].score
                            : 0}{' '}
                        <span className="text-sm text-white/50">pts</span>
                    </div>
                </div>
            </div>

            <div className="mb-6 flex w-full shrink-0 flex-col items-center">
                <div
                    className={`font-titre mb-2 flex items-center gap-4 text-6xl md:text-7xl ${state.timeLeft <= 10 && !isTransition ? 'animate-pulse text-orange-500' : 'text-destructive drop-shadow-[0_0_20px_rgba(255,42,95,0.5)]'}`}
                >
                    <Timer className="h-12 w-12 md:h-16 md:w-16" /> {state.timeLeft}s
                </div>
                <p className="font-texte text-sm tracking-widest text-white/50 uppercase">
                    Piste {derived.currentRoundIndex + 1} / {state.match.playlist.length}
                </p>
            </div>

            <div className="flex w-full max-w-4xl flex-1 flex-col items-center gap-6">
                {isTransition && derived.currentSong && (
                    <div className="flex w-full max-w-md items-center gap-4 rounded-xl bg-white/5 p-3">
                        <img
                            src={derived.currentSong.album.cover_xl}
                            alt="Cover"
                            className="h-16 w-16 rounded-lg object-cover shadow-lg"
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

                <div className="w-full">
                    <LyricsGrid
                        lyricsData={state.lyricsData}
                        isFetchingLyrics={!state.lyricsData}
                        gameStatus={state.gameStatus}
                        lastFoundWord={state.lastFoundWord}
                        alignment="center"
                        activeWordCoords={state.activeWordCoords}
                        currentInput={state.currentInput}
                        onWordClick={actions.handleWordClick}
                    />
                </div>

                {state.gameStatus === 'won' && !isTransition && (
                    <p className="font-texte text-secondary text-center tracking-widest uppercase">
                        Tout trouvé ! En attente des autres joueurs...
                    </p>
                )}

                {isTransition && (
                    <div className="w-full max-w-md rounded-2xl border border-white/5 bg-black/20 p-4">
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
                                        <span className="font-titre text-white/40">#{i + 1}</span>
                                        <span className="font-titre max-w-[120px] truncate text-white">
                                            {p.username}
                                        </span>
                                    </div>
                                    <span className="font-titre text-secondary">{p.score} pts</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
