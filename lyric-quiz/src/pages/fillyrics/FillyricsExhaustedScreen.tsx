import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ClipboardList, ShieldCheck, Terminal } from 'lucide-react';

interface FillyricsExhaustedScreenProps {
    onContinue: () => void;
}

export default function FillyricsExhaustedScreen({ onContinue }: FillyricsExhaustedScreenProps) {
    const fallingLines = Array.from({ length: 30 }).map((_, i) => ({
        id: i,
        left: `${Math.random() * 100}%`,
        duration: Math.random() * 2 + 2,
        delay: Math.random() * 2,
        height: `${Math.random() * 10 + 10}rem`,
    }));

    return (
        <div className="bg-background relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-6 text-center selection:bg-[#4ade80] selection:text-black">
            <div className="absolute inset-0 z-0 overflow-hidden opacity-30">
                {fallingLines.map((line) => (
                    <motion.div
                        key={line.id}
                        initial={{ y: '-100%', opacity: 0 }}
                        animate={{ y: '100vh', opacity: [0, 1, 0] }}
                        transition={{
                            duration: line.duration,
                            repeat: Infinity,
                            delay: line.delay,
                            ease: 'linear',
                        }}
                        className="absolute w-[1px] bg-gradient-to-b from-transparent via-[#4ade80] to-transparent"
                        style={{ left: line.left, height: line.height }}
                    />
                ))}
            </div>

            <motion.div
                animate={{ opacity: [0.1, 0.2, 0.1] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 z-0 m-auto h-[40vh] w-[40vh] rounded-full bg-[#4ade80] blur-[150px]"
            />

            <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="relative z-10 flex w-full max-w-lg flex-col items-center"
            >
                <motion.div
                    animate={{ y: [-5, 5, -5] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                    className="mb-6 flex items-center justify-center"
                >
                    <AlertTriangle className="h-20 w-20 text-[#4ade80] drop-shadow-[0_0_20px_rgba(74,222,128,0.8)] md:h-24 md:w-24" />
                </motion.div>

                <h1 className="font-titre mb-2 text-5xl text-white drop-shadow-lg md:text-6xl">
                    ZONE{' '}
                    <span className="text-[#4ade80] drop-shadow-[0_0_15px_rgba(74,222,128,0.6)]">
                        NETTOYÉE
                    </span>
                </h1>

                <h2 className="mb-8 font-mono text-xl tracking-[0.3em] text-[#4ade80]/80 uppercase">
                    Cibles Épuisées
                </h2>

                <div className="glass-panel mb-10 w-full border-[#4ade80]/30 bg-black/60 p-6 shadow-[0_0_30px_rgba(74,222,128,0.15)] backdrop-blur-xl sm:p-8">
                    <div className="mb-4 flex items-center justify-center gap-2 text-[#4ade80]">
                        <ShieldCheck className="h-6 w-6" />
                    </div>
                    <p className="font-texte text-lg leading-relaxed text-white/80 md:text-xl">
                        Impressionnant. <br />
                        <br />
                        Le système ne trouve plus aucun contrat disponible pour cette sélection
                        d'artistes. Tu as littéralement{' '}
                        <strong className="text-white">nettoyé toute la zone</strong>.
                    </p>

                    <div className="mt-8 flex items-center justify-center gap-3 text-[#4ade80]/60">
                        <Terminal className="h-5 w-5" />
                        <span className="font-mono text-xs tracking-widest uppercase sm:text-sm">
                            Base de données vidée
                        </span>
                    </div>
                </div>

                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                        onClick={onContinue}
                        className="font-titre flex h-14 items-center justify-center gap-3 rounded-full border border-[#4ade80]/50 bg-[#4ade80] px-10 text-lg text-black shadow-[0_0_20px_rgba(74,222,128,0.4)] transition-all hover:bg-[#4ade80]/80"
                    >
                        <ClipboardList className="h-5 w-5" />
                        VOIR LE DÉBRIEFING
                    </Button>
                </motion.div>
            </motion.div>
        </div>
    );
}
