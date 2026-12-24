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
import FillyricsExhaustedScreen from '@/pages/fillyrics/FillyricsExhaustedScreen.tsx';
import { SelectionItem } from '@/pages/fillyrics/FillyricsLobbyScreen';
import {
    applyRoundResult,
    CHOICE_TIME,
    ContractState,
    createContractState,
    getDifficulty,
    getRules,
} from '@/features/fillyrics/contracts';
import { FillyricsSettings, parseFillyricsSettings } from '@/lib/gameSettings';
import { useAuth } from '@/contexts/AuthContext';
import { saveFillyricsSession } from '@/lib/history';
import { Song } from '@/types';

type Phase = 'mixing' | 'preview' | 'playing' | 'exhausted' | 'summary';

interface RoundStats {
    foundWords: number;
    totalWords: number;
    speedBonus: number;
    timeLeftRound: number;
}

interface RoundResult {
    song: Song;
    won: boolean;
    points: number;
    stats: RoundStats;
}

interface RoundSetup {
    difficulty: { targetWordCount: number; thresholdPercent: number };
    contractTime: number;
}

const ADVANCE_DELAY_MS = 500;

export default function FillyricsGameScreen() {
    const location = useLocation();
    const navigate = useNavigate();
    const selection: unknown = location.state?.selection;
    const isValidSelection = Array.isArray(selection);
    const settings = useMemo(
        () => parseFillyricsSettings(location.state?.settings),
        [location.state?.settings]
    );
    const [runKey, setRunKey] = useState(0);

    useEffect(() => {
        if (!isValidSelection) navigate('/mode/fillyrics', { replace: true });
    }, [isValidSelection, navigate]);

    if (!isValidSelection) return null;

    return (
        <FillyricsSoloRun
            key={runKey}
            selection={selection as SelectionItem[]}
            settings={settings}
            onReplay={() => setRunKey((k) => k + 1)}
        />
    );
}

function FillyricsSoloRun({
    selection,
    settings,
    onReplay,
}: {
    selection: SelectionItem[];
    settings: FillyricsSettings;
    onReplay: () => void;
}) {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [phase, setPhase] = useState<Phase>('mixing');
    const { difficulty } = settings;
    const rules = getRules(difficulty);
    const [contractState, setContractState] = useState<ContractState>(() =>
        createContractState(difficulty)
    );
    const [roundSetup, setRoundSetup] = useState<RoundSetup>(() => ({
        difficulty: getDifficulty(0, difficulty),
        contractTime: rules.intactTime,
    }));
    const [skipsLeft, setSkipsLeft] = useState(rules.skips);
    const [playedRoundsCount, setPlayedRoundsCount] = useState(0);
    const [choiceCountdown, setChoiceCountdown] = useState(CHOICE_TIME);
    const [showExtractionModal, setShowExtractionModal] = useState(false);
    const [roundResults, setRoundResults] = useState<RoundResult[]>([]);
    const [sessionId] = useState(() => crypto.randomUUID());

    const { currentSong, nextSong, status, error, hasNext, isLoadingNext, advance } =
        useFillyricsPlaylist(selection);

    const audioRef = useRef<HTMLAudioElement>(null);
    const canScrollRef = useRef(true);
    const contractStateRef = useRef(contractState);
    const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const sessionSavedRef = useRef(false);

    useEffect(() => {
        if (sessionSavedRef.current || !user || selection.length === 0) return;
        sessionSavedRef.current = true;
        saveFillyricsSession(user, sessionId, selection, settings);
    }, [user, sessionId, selection, settings]);

    useEffect(() => {
        return () => {
            if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
        };
    }, []);

    useEffect(() => {
        if (phase === 'mixing' && currentSong) setPhase('preview');
    }, [phase, currentSong]);

    useEffect(() => {
        if (
            (phase === 'mixing' || phase === 'preview' || phase === 'playing') &&
            !currentSong &&
            status === 'exhausted'
        ) {
            setPhase('exhausted');
        }
    }, [phase, currentSong, status]);

    useEffect(() => {
        if (status === 'error') {
            navigate('/mode/fillyrics', {
                state: { error: error || 'Erreur lors de la préparation du mix.' },
                replace: true,
            });
        }
    }, [status, error, navigate]);

    const handlePlay = useCallback(() => {
        if (audioRef.current) audioRef.current.pause();
        const state = contractStateRef.current;
        setRoundSetup({
            difficulty: getDifficulty(state.level, difficulty),
            contractTime: state.contracts[0] ?? getRules(difficulty).intactTime,
        });
        setPhase('playing');
    }, [difficulty]);

    useEffect(() => {
        if (phase === 'preview' && currentSong && !showExtractionModal) {
            if (choiceCountdown > 0) {
                const timer = setTimeout(() => setChoiceCountdown((prev) => prev - 1), 1000);
                return () => clearTimeout(timer);
            }
            handlePlay();
        }
    }, [choiceCountdown, phase, showExtractionModal, currentSong, handlePlay]);

    const triggerNext = useCallback(() => {
        if (phase !== 'preview' || showExtractionModal || !hasNext || skipsLeft <= 0) return;
        setSkipsLeft((prev) => prev - 1);
        advance();
    }, [phase, showExtractionModal, hasNext, skipsLeft, advance]);

    useEffect(() => {
        const handleWheel = (e: WheelEvent) => {
            if (phase !== 'preview' || !currentSong || showExtractionModal) return;
            if (e.deltaY > 50 && canScrollRef.current) {
                canScrollRef.current = false;
                triggerNext();
                setTimeout(() => (canScrollRef.current = true), 800);
            }
        };
        window.addEventListener('wheel', handleWheel);
        return () => window.removeEventListener('wheel', handleWheel);
    }, [phase, currentSong, showExtractionModal, triggerNext]);

    const scheduleAdvance = useCallback(
        (delay: number) => {
            if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
            advanceTimeoutRef.current = setTimeout(() => {
                advanceTimeoutRef.current = null;
                advance();
                setChoiceCountdown(CHOICE_TIME);
                setPhase('preview');
            }, delay);
        },
        [advance]
    );

    const handleSkipRound = useCallback(() => {
        scheduleAdvance(0);
    }, [scheduleAdvance]);

    const handleRoundEnd = useCallback(
        (won: boolean, points: number, stats: RoundStats) => {
            const { state: nextState } = applyRoundResult(
                contractStateRef.current,
                {
                    won,
                    foundWords: stats.foundWords,
                    totalWords: stats.totalWords,
                    thresholdPercent: roundSetup.difficulty.thresholdPercent,
                },
                difficulty
            );
            contractStateRef.current = nextState;
            setContractState(nextState);
            setSkipsLeft(getRules(difficulty).skips);
            setPlayedRoundsCount((prev) => prev + 1);
            if (currentSong) {
                setRoundResults((prev) => [...prev, { song: currentSong, won, points, stats }]);
            }

            if (nextState.contracts.length === 0) {
                setPhase('summary');
                return;
            }
            scheduleAdvance(ADVANCE_DELAY_MS);
        },
        [roundSetup, difficulty, currentSong, scheduleAdvance]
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
                    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
                    setPhase('summary');
                }}
            />

            {phase === 'mixing' && <FillyricsBriefing difficulty={difficulty} />}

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
                    contracts={contractState.contracts}
                    choiceCountdown={choiceCountdown}
                    audioRef={audioRef}
                    isFetchingMore={isLoadingNext}
                    isLastRound={!hasNext}
                    isExtractionModalOpen={showExtractionModal}
                    onTriggerNext={triggerNext}
                    onPlay={handlePlay}
                    canSkip={hasNext}
                    nextSong={nextSong}
                    maxContracts={rules.maxContracts}
                    skipsLeft={skipsLeft}
                    intactTime={rules.intactTime}
                />
            )}

            {phase === 'playing' && currentSong && (
                <FillyricsGameRound
                    key={currentSong.id}
                    sessionId={sessionId}
                    song={currentSong}
                    nextSong={nextSong}
                    roundIndex={playedRoundsCount}
                    currentContractTime={roundSetup.contractTime}
                    intactTime={rules.intactTime}
                    damagedTime={rules.damagedTime}
                    difficulty={roundSetup.difficulty}
                    isContractDamaged={roundSetup.contractTime < rules.intactTime}
                    onRoundEnd={handleRoundEnd}
                    onSkip={handleSkipRound}
                />
            )}

            {phase === 'exhausted' && (
                <FillyricsExhaustedScreen onContinue={() => setPhase('summary')} />
            )}

            {phase === 'summary' && (
                <FillyricsSummaryScreen
                    results={roundResults}
                    onReplay={onReplay}
                    onQuit={() => navigate('/mode/fillyrics')}
                />
            )}
        </div>
    );
}
