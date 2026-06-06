import { Button } from '@/components/ui/button.tsx';
import { ArrowLeft, Eye, Loader2, Swords, Trophy } from 'lucide-react';
import { MultiplayerMatch, PlayerState } from '@/types.ts';

interface Props {
    match: MultiplayerMatch;
    user: any;
    sortedPlayers: PlayerState[];
    isSpectator: boolean;
    isCreatingRematch: boolean;
    isJoiningRematch: boolean;
    onQuit: () => void;
    onJoinRematch: () => void;
    onCreateRematch: () => void;
}

export default function MultiplayerEndScreen({
    match,
    user,
    sortedPlayers,
    isSpectator,
    isCreatingRematch,
    isJoiningRematch,
    onQuit,
    onJoinRematch,
    onCreateRematch,
}: Props) {
    const isGameCompletelyFinished = match.status === 'finished';

    return (
        <div className="bg-background relative flex min-h-screen flex-col items-center p-6 pt-24">
            <Button variant="ghost" onClick={onQuit} className="font-texte absolute top-6 left-6">
                <ArrowLeft className="mr-2 h-5 w-5" /> Quitter
            </Button>

            <div className="animate-in zoom-in-95 flex w-full max-w-2xl flex-col items-center rounded-3xl border border-white/10 bg-black/40 p-8 shadow-2xl backdrop-blur-md duration-500">
                {isGameCompletelyFinished ? (
                    <>
                        <Trophy className="mb-6 h-20 w-20 text-[#d4af37] drop-shadow-[0_0_30px_rgba(212,175,55,0.6)]" />
                        <h2 className="font-titre mb-2 text-5xl text-white">CLASSEMENT FINAL</h2>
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

                {!isSpectator && (
                    <div className="animate-in fade-in flex w-full flex-col gap-3">
                        {match.rematch_id ? (
                            <Button
                                onClick={onJoinRematch}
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
                                onClick={onCreateRematch}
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
