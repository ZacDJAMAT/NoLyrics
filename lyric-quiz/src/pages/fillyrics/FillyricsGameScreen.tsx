import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFillyricsPlaylist } from '@/hooks/useFillyricsPlaylist';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';

// 👉 IMPORTS DES SOUS-COMPOSANTS
import FillyricsBriefing from '@/features/fillyrics/FillyricsBriefing';
import FillyricsPreview from '@/features/fillyrics/FillyricsPreview';
import ExtractionModal from '@/components/modals/ExtractionModal';
import FillyricsGameRound from '@/features/fillyrics/FillyricsGameRound.tsx';
import FillyricsSummaryScreen from '@/pages/fillyrics/FillyricsSummaryScreen.tsx';

export default function FillyricsGameScreen() {
    const location = useLocation();
    const navigate = useNavigate();
    const selection = location.state?.selection;

    // --- ÉTATS GLOBAUX ---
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

    // ♾️ MOTEUR DE SWIPE INFINI
    useEffect(() => {
        const remainingTracks = playlist.length - currentRoundIndex;
        if (remainingTracks <= 4 && !isFetchingMore && !isCatalogExhausted) {
            loadMore();
        }
    }, [currentRoundIndex, playlist.length, isFetchingMore, isCatalogExhausted, loadMore]);

    // 🚀 Lancement automatique dès que le mixage est terminé
    useEffect(() => {
        if (phase === 'mixing' && !isMixing && playlist.length > 0) {
            setPhase('preview');
        }
    }, [isMixing, playlist.length, phase]);

    // ⏱️ Chrono de choix (se fige si modale ouverte)
    useEffect(() => {
        if (phase === 'preview' && !showExtractionModal) {
            if (choiceCountdown > 0) {
                const timer = setTimeout(() => setChoiceCountdown((prev) => prev - 1), 1000);
                return () => clearTimeout(timer);
            } else if (choiceCountdown === 0) {
                handlePlay();
            }
        }
    }, [choiceCountdown, phase, showExtractionModal]);

    // 🖱️ Détection globale du Scroll Molette pour passer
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

    // Erreur de playlist
    useEffect(() => {
        if (mixError) {
            navigate('/mode/fillyrics', { state: { error: mixError }, replace: true });
        }
    }, [mixError, navigate]);

    // --- ACTIONS ---
    const handlePlay = useCallback(() => {
        if (audioRef.current) audioRef.current.pause();
        setPhase('playing');
    }, []);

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
            // Algorithmes d'assistance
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
                if (currentRoundIndex >= playlist.length - 1 && isCatalogExhausted) {
                    navigate('/mode/fillyrics/exhausted');
                } else {
                    nextRound();
                    setChoiceCountdown(30);
                    setPhase('preview');
                }
            };

            // Gestion de l'économie des contrats
            setContracts((prev) => {
                const newContracts = [...prev];
                const isPerfect = stats.foundWords === stats.totalWords && stats.totalWords > 0;

                if (!won) {
                    newContracts.shift();
                    consecutivePerfectsRef.current = 0;
                } else {
                    newContracts[0] = 30; // Sécurisé = Reset 100%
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
            playlist.length,
            isCatalogExhausted,
            contracts.length,
            defibrillatorAlgorithm,
            pivotAlgorithm,
            navigate,
        ]
    );

    return (
        <div className="relative">
            {/* BOUTON D'EXTRACTION GLOBAL */}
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

            {/* MODALE D'EXTRACTION */}
            <ExtractionModal
                isOpen={showExtractionModal}
                onClose={() => setShowExtractionModal(false)}
                onConfirm={() => {
                    setShowExtractionModal(false);
                    setPhase('summary');
                }}
            />

            {/* ORCHESTRATION DES VUES */}
            {phase === 'mixing' && <FillyricsBriefing />}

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
