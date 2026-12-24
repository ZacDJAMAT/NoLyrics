import { useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Loader2, LogOut, Timer } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useFillyricsMultiplayerGame } from '@/hooks/useFillyricsMultiplayerGame';
import MultiplayerEndScreen from '@/components/multiplayer/MultiplayerEndScreen';
import FillyricsPreview from '@/features/fillyrics/FillyricsPreview';
import FillyricsGameRound from '@/features/fillyrics/FillyricsGameRound';
import { getDifficulty } from '@/features/fillyrics/contracts';

export default function FillyricsMultiplayerGameScreen() {
    const { matchId } = useParams<{ matchId: string }>();
    const { user } = useAuth();
    const audioRef = useRef<HTMLAudioElement>(null);

    const { state, derived, actions } = useFillyricsMultiplayerGame(matchId, user);
    const { match } = state;

    if (!match) {
        return (
            <div className="bg-background flex min-h-screen items-center justify-center p-6">
                <Loader2 className="text-secondary mb-6 h-12 w-12 animate-spin" />
            </div>
        );
    }

    if (match.status === 'finished' || derived.isSpectator || derived.isEliminated) {
        return (
            <MultiplayerEndScreen
                match={match}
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

    const song = derived.currentSong;
    if (!song) {
        return (
            <div className="bg-background flex min-h-screen items-center justify-center p-6">
                <Loader2 className="text-secondary mb-6 h-12 w-12 animate-spin" />
            </div>
        );
    }

    const extractionButton = (
        <div className="fixed bottom-6 left-6 z-50">
            <Button
                variant="outline"
                onClick={actions.handleQuitMatch}
                className="font-texte border-destructive/50 text-destructive hover:bg-destructive rounded-full bg-black/40 shadow-lg backdrop-blur-md transition-all hover:text-white"
            >
                <LogOut className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">EXTRACTION</span>
            </Button>
        </div>
    );

    if (match.sync_round_status === 'transition') {
        return (
            <div className="relative">
                {extractionButton}
                <FillyricsPreview
                    currentSong={song}
                    contracts={state.contracts}
                    choiceCountdown={state.timeLeft}
                    audioRef={audioRef}
                    isFetchingMore={false}
                    isLastRound={derived.currentRoundIndex === match.playlist.length - 1}
                    isExtractionModalOpen={false}
                    canSkip={derived.canSkip}
                    nextSong={derived.nextSong}
                    maxContracts={state.rules.maxContracts}
                    skipsLeft={derived.skipsLeft}
                    intactTime={state.rules.intactTime}
                    onTriggerNext={actions.handleSkipPreview}
                    onPlay={actions.handleReady}
                />
                {derived.isReady && (
                    <div className="pointer-events-none fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full border border-white/10 bg-black/60 px-6 py-2.5 backdrop-blur-md">
                        <span className="font-texte text-secondary text-xs tracking-widest uppercase">
                            Prêt ! En attente des autres joueurs...
                        </span>
                    </div>
                )}
            </div>
        );
    }

    if (derived.hasAnswered) {
        return (
            <div className="bg-background text-foreground relative flex min-h-screen flex-col items-center p-6 pt-24">
                {extractionButton}
                <div className="mb-6 flex w-full shrink-0 flex-col items-center">
                    <p className="font-texte mb-1 text-xs tracking-widest text-white/50 uppercase">
                        Fin de la manche dans
                    </p>
                    <div
                        className={`font-titre mb-2 flex items-center gap-4 text-6xl md:text-7xl ${state.timeLeft <= 10 ? 'animate-pulse text-orange-500' : 'text-destructive drop-shadow-[0_0_20px_rgba(255,42,95,0.5)]'}`}
                    >
                        <Timer className="h-12 w-12 md:h-16 md:w-16" /> {state.timeLeft}s
                    </div>
                    <p className="font-texte text-sm tracking-widest text-white/50 uppercase">
                        Piste {derived.currentRoundIndex + 1} / {match.playlist.length}
                    </p>
                </div>

                <div className="flex w-full max-w-md flex-col items-center gap-6">
                    <div className="flex w-full items-center gap-4 rounded-xl bg-white/5 p-3">
                        <img
                            src={song.album.cover_xl}
                            alt="Cover"
                            className="h-16 w-16 rounded-lg object-cover shadow-lg"
                        />
                        <div className="flex flex-col overflow-hidden text-left">
                            <p className="font-titre truncate text-lg text-white">{song.title}</p>
                            <p className="font-texte truncate text-sm text-white/50">
                                {song.artist.name}
                            </p>
                        </div>
                    </div>

                    <p className="font-texte text-secondary text-center tracking-widest uppercase">
                        En attente des autres joueurs...
                    </p>

                    <div className="w-full rounded-2xl border border-white/5 bg-black/20 p-4">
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
                </div>
            </div>
        );
    }

    return (
        <div className="relative">
            {extractionButton}
            <FillyricsGameRound
                key={`${match.id}_${derived.currentRoundIndex}`}
                sessionId={state.sessionId}
                song={song}
                nextSong={derived.nextSong}
                roundIndex={derived.currentRoundIndex}
                currentContractTime={state.contracts[0]}
                intactTime={state.rules.intactTime}
                damagedTime={state.rules.damagedTime}
                difficulty={getDifficulty(state.contractState.level, state.difficulty)}
                isContractDamaged={state.contracts[0] < state.rules.intactTime}
                seed={`${match.id}_${derived.currentRoundIndex}`}
                onRoundEnd={actions.handleRoundEnd}
                onSkip={actions.handleRoundSkip}
            />
        </div>
    );
}
