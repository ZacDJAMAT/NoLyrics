import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import { MousePointer2, ShieldAlert, Star, ArrowDownToLine, Loader2 } from 'lucide-react';

const SLIDES = [
    {
        id: 'cible',
        title: 'LA CIBLE',
        desc: (
            <>
                Tu as <strong className="text-[#4ade80]">30 secondes</strong> pour scroller vers le
                bas. Aucun retour en arrière possible. Choisis bien.
            </>
        ),
        visual: (
            <div className="relative">
                <MousePointer2 className="h-16 w-16 text-white opacity-20" />
                <motion.div
                    animate={{ y: [0, 10, 0] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                    className="absolute inset-0 flex items-center justify-center"
                >
                    <ArrowDownToLine className="h-8 w-8 text-[#4ade80] drop-shadow-[0_0_10px_rgba(74,222,128,0.8)]" />
                </motion.div>
            </div>
        ),
    },
    {
        id: 'survie',
        title: 'LA SURVIE',
        desc: (
            <>
                Dès qu'un contrat est sécurisé, la jauge de temps{' '}
                <strong className="text-[#4ade80]">remonte à 100%</strong>. Le vide est puni.
            </>
        ),
        visual: (
            <div className="relative flex h-16 w-32 rounded-full border-2 border-white/20 p-1">
                <motion.div
                    animate={{ width: ['20%', '100%'] }}
                    transition={{
                        repeat: Infinity,
                        duration: 1.5,
                        ease: 'easeOut',
                        repeatDelay: 0.5,
                    }}
                    className="h-full rounded-full bg-[#4ade80] shadow-[0_0_15px_rgba(74,222,128,0.6)]"
                />
            </div>
        ),
    },
    {
        id: 'prime',
        title: 'LA PRIME',
        desc: (
            <>
                Trouve tous les mots (100%){' '}
                <strong className="text-[#4ade80]">3 fois de suite</strong> pour récupérer un
                contrat perdu.
            </>
        ),
        visual: (
            <div className="flex gap-2">
                <Star className="h-12 w-12 fill-[#4ade80] text-[#4ade80] drop-shadow-[0_0_10px_rgba(74,222,128,0.8)]" />
                <Star className="h-12 w-12 fill-[#4ade80] text-[#4ade80] drop-shadow-[0_0_10px_rgba(74,222,128,0.8)]" />
                <motion.div
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                >
                    <Star className="h-12 w-12 fill-[#4ade80] text-[#4ade80] drop-shadow-[0_0_15px_rgba(74,222,128,1)]" />
                </motion.div>
            </div>
        ),
    },
];

export default function FillyricsBriefing() {
    const [step, setStep] = useState(0);
    const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // --- NAVIGATION EN BOUCLE INFINIE ---
    const handleNext = () => {
        setStep((prev) => (prev + 1) % SLIDES.length);
    };

    const handlePrev = () => {
        setStep((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1));
    };

    // --- GESTION DU PAVÉ TACTILE / SOURIS (WHEEL) ---
    const handleWheel = (e: React.WheelEvent) => {
        if (wheelTimeoutRef.current) return; // Empêche le déclenchement multiple

        const threshold = 30; // Sensibilité pour éviter les micro-mouvements

        if (e.deltaX > threshold || e.deltaY > threshold) {
            handleNext();
            lockWheel();
        } else if (e.deltaX < -threshold || e.deltaY < -threshold) {
            handlePrev();
            lockWheel();
        }
    };

    const lockWheel = () => {
        wheelTimeoutRef.current = setTimeout(() => {
            wheelTimeoutRef.current = null;
        }, 800); // 800ms de cooldown après un swipe au pavé tactile
    };

    // --- GESTION DU SWIPE SUR ÉCRAN TACTILE (PAN) ---
    const handleDragEnd = (_e: any, info: PanInfo) => {
        if (info.offset.x < -50) handleNext(); // Swipe gauche -> Suivant
        if (info.offset.x > 50) handlePrev(); // Swipe droite -> Précédent
    };

    // --- GESTION DU CLAVIER (ESPACE) ---
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'Space') {
                e.preventDefault();
                handleNext();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Nettoyage du timeout au démontage
    useEffect(() => {
        return () => {
            if (wheelTimeoutRef.current) clearTimeout(wheelTimeoutRef.current);
        };
    }, []);

    return (
        <div
            className="bg-background relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden p-6 selection:bg-[#4ade80] selection:text-black"
            onClick={handleNext} // Le clic n'importe où passe au suivant
            onWheel={handleWheel} // Écoute le pavé tactile
        >
            {/* Lignes de code en fond subtil */}
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col justify-center opacity-[0.03]">
                {Array.from({ length: 20 }).map((_, i) => (
                    <div
                        key={i}
                        className="mb-2 h-4 w-full bg-[#4ade80]"
                        style={{
                            transform: `translateX(${Math.random() * 100 - 50}%)`,
                            width: `${Math.random() * 50 + 50}%`,
                        }}
                    />
                ))}
            </div>

            <div className="z-10 flex w-full max-w-lg flex-col items-center">
                <div className="mb-8 flex w-full items-center justify-between">
                    <h2 className="flex items-center gap-2 font-mono text-sm tracking-[0.3em] text-[#4ade80]/60 uppercase">
                        <ShieldAlert className="h-4 w-4" /> RÈGLES DU JEU
                    </h2>
                    {/* Indicateur de chargement continu */}
                    <div className="flex items-center gap-2 text-[#4ade80]/60">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="animate-pulse font-mono text-xs uppercase">
                            Décryptage...
                        </span>
                    </div>
                </div>

                {/* Conteneur interactif de la règle */}
                <motion.div
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    onDragEnd={handleDragEnd}
                    // Arrête la propagation du clic lors d'un "drag" pour éviter de déclencher handleNext deux fois
                    onClick={(e) => e.stopPropagation()}
                    className="relative flex h-64 w-full cursor-grab items-center justify-center rounded-2xl border border-[#4ade80]/30 bg-black/60 p-8 text-center shadow-[0_0_30px_rgba(74,222,128,0.15)] backdrop-blur-xl active:cursor-grabbing"
                >
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, x: 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -50 }}
                            transition={{ duration: 0.2 }}
                            className="flex flex-col items-center gap-6"
                        >
                            {SLIDES[step].visual}
                            <div>
                                <h3 className="font-titre mb-2 text-2xl text-white">
                                    {SLIDES[step].title}
                                </h3>
                                <p className="font-texte text-white/70">{SLIDES[step].desc}</p>
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </motion.div>

                {/* Pagination (Points cliquables) */}
                <div className="mt-8 flex gap-3">
                    {SLIDES.map((_, i) => (
                        <button
                            key={i}
                            onClick={(e) => {
                                e.stopPropagation();
                                setStep(i);
                            }}
                            className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-8 bg-[#4ade80] shadow-[0_0_10px_rgba(74,222,128,0.5)]' : 'w-4 bg-white/10 hover:bg-white/30'}`}
                        />
                    ))}
                </div>

                <div className="absolute bottom-12 font-mono text-xs tracking-widest text-white/30 uppercase">
                    Glissez, Scrollez ou Cliquez
                </div>
            </div>
        </div>
    );
}
