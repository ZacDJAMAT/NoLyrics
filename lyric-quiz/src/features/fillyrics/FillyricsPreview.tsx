import { useLayoutEffect } from 'react';
import { AnimatePresence, motion, PanInfo } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, Loader2, Play, Timer } from 'lucide-react';
import { ContractIcon } from '@/components/icons/ContractIcon';
import { Song } from '@/types';
import { useFreshPreview } from '@/hooks/useFreshPreview';
import { applyVolume, useVolumeStore } from '@/stores/volume';

interface FillyricsPreviewProps {
    currentSong: Song;
    contracts: number[];
    choiceCountdown: number;
    audioRef: React.RefObject<HTMLAudioElement | null>;
    isFetchingMore: boolean;
    isLastRound: boolean;
    isExtractionModalOpen: boolean;
    onTriggerNext: () => void;
    onPlay: () => void;
    canSkip?: boolean;
    nextSong?: Song | null;
    maxContracts?: number;
    skipsLeft?: number;
    intactTime?: number;
}

export default function FillyricsPreview({
    currentSong,
    contracts,
    choiceCountdown,
    audioRef,
    isFetchingMore,
    isLastRound,
    isExtractionModalOpen,
    onTriggerNext,
    onPlay,
    canSkip = true,
    nextSong,
    maxContracts = 5,
    skipsLeft,
    intactTime = 30,
}: FillyricsPreviewProps) {
    const { url, refresh } = useFreshPreview(currentSong, nextSong);
    const volume = useVolumeStore((s) => s.volume);
    const muted = useVolumeStore((s) => s.muted);
    const skipsExhausted = skipsLeft !== undefined && skipsLeft <= 0;

    useLayoutEffect(() => {
        applyVolume(audioRef.current);
    }, [audioRef, volume, muted, url, isExtractionModalOpen]);

    const handleSwipeSkip = (_e: any, info: PanInfo) => {
        if (canSkip && !skipsExhausted && info.offset.y < -50 && !isExtractionModalOpen)
            onTriggerNext();
    };

    return (
        <div className="bg-background text-foreground relative flex min-h-screen flex-col items-center justify-center overflow-hidden">
            <div
                className="absolute inset-0 z-0 scale-110 transform-gpu bg-cover bg-center bg-no-repeat opacity-40 blur-2xl transition-all duration-700"
                style={{ backgroundImage: `url(${currentSong.album.cover_xl})` }}
            />
            <div className="absolute inset-0 z-0 bg-black/60" />

            <div className="absolute top-6 z-30 flex w-full max-w-xl items-center justify-between px-6">
                <div className="mt-2 flex gap-1.5">
                    {[...Array(maxContracts)].map((_, i) => {
                        const isActive = i < contracts.length;
                        const isCurrent = i === 0 && isActive;
                        const isDamaged = isCurrent && contracts[0] < intactTime;

                        return (
                            <div
                                key={i}
                                className={`relative h-10 w-8 transition-all duration-300 ${isActive ? 'opacity-100 drop-shadow-[0_0_8px_rgba(255,232,124,0.5)]' : 'opacity-20 grayscale'}`}
                            >
                                <ContractIcon className="h-full w-full" />
                                {isDamaged && (
                                    <div className="bg-destructive absolute right-1 -bottom-1 left-1 h-0.5 rounded-full" />
                                )}
                            </div>
                        );
                    })}
                </div>
                <div
                    className={`font-titre flex items-center gap-2 text-3xl ${choiceCountdown <= 5 ? 'text-destructive animate-pulse' : 'text-secondary'}`}
                >
                    <Timer className="h-8 w-8" />
                    {choiceCountdown}s
                </div>
            </div>

            {url && !isExtractionModalOpen && (
                <audio ref={audioRef} src={url} autoPlay loop onError={refresh} />
            )}

            <div className="z-10 mt-8 flex w-full max-w-md flex-col items-center px-4">
                <div className="relative flex w-full justify-center">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={currentSong.id}
                            initial={{ opacity: 0, y: 300, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -300, scale: 0.8 }}
                            transition={{ type: 'spring', stiffness: 250, damping: 25 }}
                            drag={canSkip ? 'y' : false}
                            dragConstraints={{ top: 0, bottom: 0 }}
                            onDragEnd={handleSwipeSkip}
                            className="flex w-full cursor-grab flex-col items-center active:cursor-grabbing"
                        >
                            <img
                                src={currentSong.album.cover_xl}
                                alt={currentSong.title}
                                className="pointer-events-none mb-6 h-64 w-64 rounded-[2rem] object-cover shadow-[0_20px_50px_rgba(0,0,0,0.6)] md:h-80 md:w-80"
                            />
                            <h2 className="font-titre line-clamp-2 w-full text-center text-4xl text-white drop-shadow-md">
                                {currentSong.title}
                            </h2>
                            <p className="font-texte text-secondary mb-8 text-xl">
                                {currentSong.artist.name}
                            </p>
                        </motion.div>
                    </AnimatePresence>

                    {canSkip && (
                        <div className="absolute top-32 right-0 z-30 -translate-y-1/2 sm:-right-4 md:top-40">
                            <Button
                                onClick={onTriggerNext}
                                variant="ghost"
                                disabled={
                                    (isFetchingMore && isLastRound) ||
                                    isExtractionModalOpen ||
                                    skipsExhausted
                                }
                                className="group flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-black/40 shadow-xl backdrop-blur-md hover:bg-white/10 disabled:opacity-50"
                            >
                                {isFetchingMore && isLastRound ? (
                                    <Loader2 className="h-8 w-8 animate-spin text-white/50" />
                                ) : (
                                    <ChevronDown className="h-8 w-8 text-white/70 transition-all group-hover:scale-110 group-hover:text-white" />
                                )}
                            </Button>
                        </div>
                    )}
                </div>

                {canSkip && (
                    <motion.div
                        animate={{ y: [0, -10, 0] }}
                        transition={{ repeat: Infinity, duration: 2 }}
                        className="pointer-events-none mb-6 flex flex-col items-center text-white/40"
                    >
                        <ChevronUp className="mb-1 h-6 w-6" />
                        <span className="font-texte text-center text-xs tracking-widest uppercase">
                            Swipe vers le haut
                        </span>
                        {skipsLeft !== undefined && (
                            <span className="font-texte mt-1 text-center text-xs text-white/60">
                                {skipsLeft} {skipsLeft > 1 ? 'passes' : 'passe'}
                            </span>
                        )}
                    </motion.div>
                )}

                <div className="z-20 flex w-full gap-4">
                    <Button
                        onClick={onPlay}
                        disabled={isExtractionModalOpen}
                        className="font-titre border-secondary/20 bg-secondary/10 hover:bg-secondary/20 h-16 w-full rounded-2xl border-2 text-2xl text-white shadow-[0_0_20px_rgba(64,201,255,0.3)] backdrop-blur-xl transition-all hover:scale-[1.02] disabled:opacity-50"
                    >
                        <Play className="mr-2 h-7 w-7 fill-current text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]" />
                        JOUER CE SON
                    </Button>
                </div>
            </div>
        </div>
    );
}
