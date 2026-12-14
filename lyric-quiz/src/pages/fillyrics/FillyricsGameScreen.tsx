import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFillyricsPlaylist } from '@/hooks/useFillyricsPlaylist';
import { Button } from '@/components/ui/button';
import { Loader2, LogOut } from 'lucide-react';

import FillyricsBriefing from '@/features/fillyrics/FillyricsBriefing';
import FillyricsPreview from '@/features/fillyrics/FillyricsPreview';
import ExtractionModal from '@/components/modals/ExtractionModal';
import FillyricsGameRound from '@/features/fillyrics/FillyricsGameRound.tsx';
import FillyricsSummaryScreen from '@/pages/fillyrics/FillyricsSummaryScreen.tsx';

export default function FillyricsGameScreen() {
    const location = useLocation();
    const navigate = useNavigate();
    const selection = location.state?.selection;

    const [phase, setPhase] = useState<'mixing' | 'preview' | 'playing' | 'summary'>('mixing');
    const [contracts, setContracts] = useState<number[]>([30, 30, 30, 30, 30]);
    const [playedRoundsCount, setPlayedRoundsCount] = useState(0);
    const [choiceCountdown, setChoiceCountdown] = useState(30);
    const [showExtractionModal, setShowExtractionModal] = useState(false);
    const [roundResults, setRoundResults] = useState<any[]>([]);

    const [reloadKey] = useState(0);
    const {
        playlist,
        currentSong,
        nextSong,
        currentRoundIndex,
        nextRound,
        isMixing,
        mixError,
        loadMore,
        isFetchingMore,
        isCatalogExhausted,
        pivotAlgorithm,
        defibrillatorAlgorithm,
    } = useFillyricsPlaylist(selection || [], reloadKey);

    const audioRef = useRef<HTMLAudioElement>(null);
    const consecutiveZeroWordsRef = useRef(0);
    const consecutiveLossesRef = useRef(0);
    const consecutivePerfectsRef = useRef(0);
    const canScrollRef = useRef(true);

    const sessionId = useMemo(() => crypto.randomUUID(), []);

    useEffect(() => {
        const remainingTracks = playlist.length - currentRoundIndex;
        if (remainingTracks <= 4 && !isFetchingMore && !isCatalogExhausted) {
            loadMore();
        }
    }, [currentRoundIndex, playlist.length, isFetchingMore, isCatalogExhausted, loadMore]);

    useEffect(() => {
        if (phase === 'mixing' && !isMixing && playlist.length > 0) {
            setPhase('preview');
        }
    }, [isMixing, playlist.length, phase]);

    useEffect(() => {
        if ((phase === 'preview' || phase === 'playing') && !currentSong && !isMixing) {
            if (isCatalogExhausted && !isFetchingMore) {
                navigate('/mode/fillyrics/exhausted');
            } else if (!isCatalogExhausted && !isFetchingMore) {
                loadMore();
            }
        }
    }, [phase, currentSong, isMixing, isCatalogExhausted, isFetchingMore, loadMore, navigate]);

    useEffect(() => {
        if (phase === 'preview' && currentSong && !showExtractionModal) {
            if (choiceCountdown > 0) {
                const timer = setTimeout(() => setChoiceCountdown((prev) => prev - 1), 1000);
                return () => clearTimeout(timer);
            } else if (choiceCountdown === 0) {
                handlePlay();
            }
        }
    }, [choiceCountdown, phase, showExtractionModal, currentSong]);

    useEffect(() => {
        const handleWheel = (e: WheelEvent) => {
            if (phase !== 'preview' || isMixing || !currentSong || showExtractionModal) return;
            if (e.deltaY > 50 && canScrollRef.current) {
                canScrollRef.current = false;
                triggerNext();
                setTimeout(() => (canScrollRef.current = true), 800);
            }
        };
        window.addEventListener('wheel', handleWheel);
        return () => window.removeEventListener('wheel', handleWheel);
    }, [phase, isMixing, currentSong, showExtractionModal]);

    useEffect(() => {
        if (mixError) {
            navigate('/mode/fillyrics', { state: { error: mixError }, replace: true });
        }
    }, [mixError, navigate]);

    const handlePlay = useCallback(() => {
        if (audioRef.current) audioRef.current.pause();
        setPhase('playing');
    }, []);

    const handleSkipRound = useCallback(() => {
        nextRound();
        setChoiceCountdown(30);
        setPhase('preview');
    }, [nextRound]);

    const triggerNext = useCallback(() => {
        if (phase !== 'preview' || showExtractionModal) return;
        if (currentRoundIndex < playlist.length - 1) {
            nextRound();
        } else if (isCatalogExhausted) {
            navigate('/mode/fillyrics/exhausted');
        } else {
            if (!isFetchingMore) loadMore();
        }
    }, [
        phase,
        currentRoundIndex,
        playlist.length,
        nextRound,
        isCatalogExhausted,
        isFetchingMore,
        loadMore,
        navigate,
        showExtractionModal,
    ]);

    const handleRoundEnd = useCallback(
        (won: boolean, points: number, stats: any) => {
            if (!won && stats?.foundWords === 0) consecutiveZeroWordsRef.current += 1;
            else consecutiveZeroWordsRef.current = 0;

            if (consecutiveZeroWordsRef.current === 2) {
                pivotAlgorithm(currentRoundIndex);
                consecutiveZeroWordsRef.current = 0;
            }

            if (!won) consecutiveLossesRef.current += 1;
            else consecutiveLossesRef.current = 0;

            if (consecutiveLossesRef.current === 2 && contracts.length > 1) {
                defibrillatorAlgorithm(currentRoundIndex);
                consecutiveLossesRef.current = 0;
            }

            setPlayedRoundsCount((prev) => prev + 1);
            setRoundResults((prev) => [
                ...prev,
                { song: playlist[currentRoundIndex], won, points, stats },
            ]);

            const advanceOrExhaust = () => {
                nextRound();
                setChoiceCountdown(30);
                setPhase('preview');
            };

            setContracts((prev) => {
                const newContracts = [...prev];
                const isPerfect = stats.foundWords === stats.totalWords && stats.totalWords > 0;

                if (!won) {
                    newContracts.shift();
                    consecutivePerfectsRef.current = 0;
                } else {
                    newContracts[0] = 30;
                    if (isPerfect) {
                        consecutivePerfectsRef.current += 1;
                        if (consecutivePerfectsRef.current >= 3) {
                            if (newContracts.length < 5) newContracts.push(30);
                            consecutivePerfectsRef.current = 0;
                        }
                    } else {
                        consecutivePerfectsRef.current = 0;
                    }
                }

                if (newContracts.length <= 0) {
                    setPhase('summary');
                } else {
                    setTimeout(advanceOrExhaust, 500);
                }
                return newContracts;
            });
        },
        [
            nextRound,
            currentRoundIndex,
            playlist,
            contracts.length,
            defibrillatorAlgorithm,
            pivotAlgorithm,
        ]
    );

    return (
        <div className="relative">
            {(phase === 'preview' || phase === 'playing') && (
                <div className="fixed bottom-6 left-6 z-50">
                    <Button
                        variant="outline"
                        onClick={() => setShowExtractionModal(true)}
                        className="font-texte border-destructive/50 text-destructive hover:bg-destructive rounded-full bg-black/40 shadow-lg backdrop-blur-md transition-all hover:text-white"
                    >
                        <LogOut className="mr-2 h-4 w-4" />
                        <span className="hidden sm:inline">EXTRACTION</span>
                    </Button>
                </div>
            )}

            <ExtractionModal
                isOpen={showExtractionModal}
                onClose={() => setShowExtractionModal(false)}
                onConfirm={() => {
                    setShowExtractionModal(false);
                    setPhase('summary');
                }}
            />

            {phase === 'mixing' && <FillyricsBriefing />}

            {(phase === 'preview' || phase === 'playing') && !currentSong && (
                <div className="bg-background fixed inset-0 z-40 flex flex-col items-center justify-center gap-4">
                    <Loader2 className="text-secondary h-8 w-8 animate-spin" />
                    <span className="font-texte text-sm text-white/60">
                        Chargement de la prochaine piste...
                    </span>
                </div>
            )}

            {phase === 'preview' && currentSong && (
                <FillyricsPreview
                    currentSong={currentSong}
                    contracts={contracts}
                    choiceCountdown={choiceCountdown}
                    audioRef={audioRef}
                    isFetchingMore={isFetchingMore}
                    isLastRound={currentRoundIndex === playlist.length - 1}
                    isExtractionModalOpen={showExtractionModal}
                    onTriggerNext={triggerNext}
                    onPlay={handlePlay}
                />
            )}

            {phase === 'playing' && currentSong && (
                <FillyricsGameRound
                    key={currentSong.id}
                    sessionId={sessionId}
                    song={currentSong}
                    nextSong={nextSong}
                    roundIndex={playedRoundsCount}
                    currentContractTime={contracts[0]}
                    onRoundEnd={handleRoundEnd}
                    onSkip={handleSkipRound}
                />
            )}

            {phase === 'summary' && (
                <FillyricsSummaryScreen
                    results={roundResults}
                    onReplay={() => window.location.reload()}
                    onQuit={() => navigate('/mode/fillyrics')}
                />
            )}
        </div>
    );
}
