import { useMemo, useState, useEffect } from 'react';
import { motion, Variants } from 'framer-motion';
import { Song } from '@/types';
import { Button } from '@/components/ui/button';
import {
    CheckCircle2,
    XCircle,
    RefreshCw,
    Home,
    Target,
    Zap,
    ShieldAlert,
    Sparkles,
} from 'lucide-react';

export interface FillyricsSummaryScreenProps {
    results: {
        song: Song;
        won: boolean;
        points: number;
        stats: { foundWords: number; totalWords: number; speedBonus: number };
    }[];
    onReplay: () => void;
    onQuit: () => void;
}

export default function FillyricsSummaryScreen({
    results,
    onReplay,
    onQuit,
}: FillyricsSummaryScreenProps) {
    const totalPoints = results.reduce((acc, curr) => acc + curr.points, 0);

    const totalFoundWords = results.reduce((acc, curr) => acc + curr.stats.foundWords, 0);
    const totalWords = results.reduce((acc, curr) => acc + curr.stats.totalWords, 0);
    const globalPrecision = totalWords > 0 ? Math.round((totalFoundWords / totalWords) * 100) : 0;

    const avgSpeedBonus =
        results.length > 0
            ? Math.round(
                  (results.reduce((acc, curr) => acc + curr.stats.speedBonus, 0) / results.length) *
                      100
              )
            : 0;

    const gradeInfo = useMemo(() => {
        if (globalPrecision >= 95)
            return {
                letter: 'S',
                color: 'text-primary border-primary drop-shadow-[0_0_30px_rgba(232,28,255,0.8)]',
                glow: 'shadow-[0_0_50px_rgba(232,28,255,0.4)]',
                phrase: 'LÉGENDAIRE',
            };
        if (globalPrecision >= 80)
            return {
                letter: 'A',
                color: 'text-[#4ade80] border-[#4ade80] drop-shadow-[0_0_20px_rgba(74,222,128,0.6)]',
                glow: 'shadow-[0_0_40px_rgba(74,222,128,0.3)]',
                phrase: 'EXCELLENT',
            };
        if (globalPrecision >= 60)
            return {
                letter: 'B',
                color: 'text-secondary border-secondary drop-shadow-[0_0_20px_rgba(64,201,255,0.6)]',
                glow: 'shadow-[0_0_40px_rgba(64,201,255,0.3)]',
                phrase: 'SOLIDE',
            };
        if (globalPrecision >= 40)
            return {
                letter: 'C',
                color: 'text-[#facc15] border-[#facc15] drop-shadow-[0_0_20px_rgba(250,204,21,0.6)]',
                glow: 'shadow-[0_0_40px_rgba(250,204,21,0.3)]',
                phrase: 'PAS MAL',
            };
        return {
            letter: 'D',
            color: 'text-destructive border-destructive drop-shadow-[0_0_20px_rgba(255,42,95,0.6)]',
            glow: 'shadow-[0_0_40px_rgba(255,42,95,0.3)]',
            phrase: 'AÏE...',
        };
    }, [globalPrecision]);

    const cardDelay = 0.15;
    const stampDelay = results.length * cardDelay + 0.5;

    const [isStampShrunk, setIsStampShrunk] = useState(false);

    useEffect(() => {
        const timer = setTimeout(
            () => {
                setIsStampShrunk(true);
            },
            (stampDelay + 1.5) * 1000
        );
        return () => clearTimeout(timer);
    }, [stampDelay]);

    const cardVariants: Variants = {
        hidden: { opacity: 0, scale: 2, y: -50 },
        visible: (i: number) => ({
            opacity: 1,
            scale: 1,
            y: 0,
            rotate: i % 2 === 0 ? -2 : 2,
            transition: {
                delay: i * cardDelay,
                type: 'spring' as const,
                stiffness: 300,
                damping: 20,
            },
        }),
    };

    return (
        // 👉 1. Le conteneur principal ne gère QUE le scroll (plus de flex centré ici)
        <div className="bg-background text-foreground relative min-h-screen w-full overflow-x-hidden overflow-y-auto pb-48">
            {/* L'ÉNROME TAMPON DE RANG */}
            <div
                className="pointer-events-none fixed inset-0 z-50 flex transition-all duration-700 ease-in-out"
                style={{
                    justifyContent: isStampShrunk ? 'flex-end' : 'center',
                    alignItems: isStampShrunk ? 'flex-start' : 'center',
                    padding: isStampShrunk ? '1rem' : '0',
                }}
            >
                <motion.div
                    layout
                    initial={{ scale: 5, opacity: 0, rotate: -12 }}
                    animate={{
                        scale: isStampShrunk ? 0.35 : 1,
                        opacity: 1,
                        rotate: isStampShrunk ? 12 : -12,
                    }}
                    transition={
                        isStampShrunk
                            ? { type: 'spring', stiffness: 200, damping: 25 }
                            : { delay: stampDelay, type: 'spring', stiffness: 250, damping: 15 }
                    }
                    style={{ transformOrigin: isStampShrunk ? 'top right' : 'center' }}
                    className={`font-titre flex flex-col items-center justify-center rounded-3xl border-8 bg-black/40 px-12 py-4 backdrop-blur-md ${gradeInfo.color} ${gradeInfo.glow}`}
                >
                    <span className="text-[10rem] leading-none md:text-[14rem]">
                        {gradeInfo.letter}
                    </span>
                    <span className="font-texte text-2xl tracking-[0.3em] uppercase opacity-80 md:text-3xl">
                        {gradeInfo.phrase}
                    </span>
                </motion.div>
            </div>

            {/* 👉 2. On crée un sous-conteneur centré (mx-auto) pour le contenu */}
            <div className="mx-auto flex w-full max-w-2xl flex-col items-center p-4 md:p-6">
                {/* EN-TÊTE : STATISTIQUES GLOBALES */}
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="z-10 mt-8 mb-10 w-full"
                >
                    <div className="mb-6 flex flex-col items-center justify-center">
                        <ShieldAlert className="mb-2 h-10 w-10 text-white/20" />
                        <h1 className="font-titre titre-neon-secondary text-4xl tracking-widest drop-shadow-[0_0_20px_rgba(64,201,255,0.4)] md:text-5xl">
                            DÉBRIEFING
                        </h1>
                    </div>

                    <div className="glass-panel border-secondary/30 mb-4 flex flex-col items-center justify-center p-6 text-center shadow-[0_0_15px_rgba(64,201,255,0.15)]">
                        <p className="font-titre text-secondary mb-1 text-[10px] tracking-widest uppercase">
                            Score Total
                        </p>
                        <p className="font-titre text-5xl text-white drop-shadow-md">
                            {totalPoints.toLocaleString()}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="glass-panel flex flex-col items-center justify-center p-4 text-center">
                            <Target className="mb-2 h-5 w-5 text-[#4ade80]" />
                            <p className="font-titre text-2xl text-white">{globalPrecision}%</p>
                            <p className="font-texte mt-1 text-[10px] tracking-widest text-white/50 uppercase">
                                Précision Globale
                            </p>
                        </div>
                        <div className="glass-panel flex flex-col items-center justify-center p-4 text-center">
                            <Zap className="mb-2 h-5 w-5 text-orange-400" />
                            <p className="font-titre text-2xl text-white">+{avgSpeedBonus}%</p>
                            <p className="font-texte mt-1 text-[10px] tracking-widest text-white/50 uppercase">
                                Bonus Vitesse
                            </p>
                        </div>
                    </div>
                </motion.div>

                <div className="relative z-10 flex w-full max-w-2xl flex-col gap-3 md:gap-4">
                    {results.map((r, i) => {
                        const isPerfect =
                            r.stats.foundWords === r.stats.totalWords && r.stats.totalWords > 0;

                        return (
                            <motion.div
                                key={i}
                                custom={i}
                                variants={cardVariants}
                                initial="hidden"
                                animate="visible"
                                style={{ zIndex: results.length - i }}
                                className={`relative flex flex-col items-center gap-4 rounded-xl border p-4 shadow-xl backdrop-blur-md transition-colors sm:flex-row ${
                                    r.won
                                        ? 'border-white/10 bg-white/5 hover:bg-white/10'
                                        : 'border-destructive/30 bg-destructive/10 hover:bg-destructive/20'
                                }`}
                            >
                                <span className="absolute top-2 left-2 font-mono text-[10px] text-white/30">
                                    #0{i + 1}
                                </span>

                                {isPerfect && (
                                    <div className="absolute -top-3 -right-3 flex rotate-12 items-center gap-1 rounded-full border border-yellow-400 bg-yellow-500/20 px-3 py-1 shadow-[0_0_15px_rgba(250,204,21,0.5)] backdrop-blur-md">
                                        <Sparkles className="h-3 w-3 text-yellow-400" />
                                        <span className="font-titre text-xs text-yellow-400 drop-shadow-md">
                                            PERFECT
                                        </span>
                                    </div>
                                )}

                                <img
                                    src={r.song.album.cover_xl}
                                    alt="cover"
                                    className={`h-16 w-16 rounded-md object-cover shadow-md sm:h-20 sm:w-20 ${!r.won && 'opacity-70 grayscale'}`}
                                />

                                <div className="flex-1 text-center sm:text-left">
                                    <p className="font-titre line-clamp-1 text-xl text-white">
                                        {r.song.title}
                                    </p>
                                    <p className="font-texte mb-2 text-sm text-white/50">
                                        {r.song.artist.name}
                                    </p>

                                    <div className="flex justify-center gap-4 sm:justify-start">
                                        <span
                                            className={`font-texte flex items-center gap-1 text-xs ${isPerfect ? 'text-yellow-400' : 'text-white/60'}`}
                                        >
                                            <Target className="h-3 w-3" />
                                            {r.stats.totalWords > 0
                                                ? Math.round(
                                                      (r.stats.foundWords / r.stats.totalWords) *
                                                          100
                                                  )
                                                : 0}
                                            %
                                        </span>
                                        <span className="font-texte flex items-center gap-1 text-xs text-white/60">
                                            <Zap className="h-3 w-3" /> +
                                            {Math.round(r.stats.speedBonus * 100)}%
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-col items-center justify-center sm:items-end">
                                    <span
                                        className={`font-titre text-2xl ${r.won ? 'text-secondary drop-shadow-[0_0_10px_rgba(64,201,255,0.4)]' : 'text-destructive drop-shadow-[0_0_10px_rgba(255,42,95,0.4)]'}`}
                                    >
                                        {r.points} pts
                                    </span>
                                    <div className="mt-1 flex items-center gap-1">
                                        {r.won ? (
                                            <>
                                                <CheckCircle2 className="h-4 w-4 text-[#4ade80]" />
                                                <span className="font-texte text-[10px] tracking-widest text-[#4ade80] uppercase">
                                                    Sécurisé
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <XCircle className="text-destructive h-4 w-4" />
                                                <span className="font-texte text-destructive text-[10px] tracking-widest uppercase">
                                                    Échoué
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            </div>

            {/* 👉 AJOUT DU pointer-events-none SUR LE CONTENEUR DU BAS */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: stampDelay + 0.5, duration: 0.5 }}
                className="pointer-events-none fixed right-0 bottom-0 left-0 z-50 flex w-full flex-col gap-4 bg-gradient-to-t from-black via-black/90 to-transparent p-6 pt-24 sm:flex-row sm:justify-center"
            >
                {/* 👉 AJOUT DU pointer-events-auto UNIQUEMENT SUR LES BOUTONS */}
                <Button
                    onClick={onReplay}
                    className="font-titre bg-secondary hover:bg-secondary/80 text-secondary-foreground pointer-events-auto h-14 w-full max-w-sm rounded-2xl text-lg shadow-[0_0_15px_rgba(64,201,255,0.4)]"
                >
                    <RefreshCw className="mr-2 h-5 w-5" /> REJOUER LA MÊME SÉLECTION
                </Button>
                <Button
                    onClick={onQuit}
                    variant="outline"
                    className="font-titre pointer-events-auto h-14 w-full max-w-sm rounded-2xl border-white/10 bg-black/60 text-lg backdrop-blur-md hover:bg-white/10"
                >
                    <Home className="mr-2 h-5 w-5" /> NOUVELLE PARTIE
                </Button>
            </motion.div>
        </div>
    );
}
