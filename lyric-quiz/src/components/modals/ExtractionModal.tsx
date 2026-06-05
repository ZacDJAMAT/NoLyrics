import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ExtractionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export default function ExtractionModal({ isOpen, onClose, onConfirm }: ExtractionModalProps) {
    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="border-destructive w-full max-w-md overflow-hidden rounded-2xl border bg-black shadow-[0_0_50px_rgba(255,42,95,0.4)]"
                    >
                        {/* Bandeau d'alerte type chantier */}
                        <div className="h-3 w-full bg-[repeating-linear-gradient(45deg,#ef4444_0,#ef4444_10px,#000_10px,#000_20px)]" />

                        <div className="flex flex-col items-center p-8 text-center">
                            <AlertTriangle className="text-destructive mb-4 h-16 w-16 drop-shadow-[0_0_15px_rgba(255,42,95,0.8)]" />
                            <h2 className="font-titre mb-2 text-3xl text-white">
                                EXTRACTION DEMANDÉE
                            </h2>
                            <p className="font-texte text-muted-foreground mb-8 text-base">
                                L'hélicoptère est en route. Si tu pars maintenant, tes contrats
                                restants seront détruits, mais{' '}
                                <strong className="text-white">
                                    ton score actuel sera sauvegardé
                                </strong>
                                .
                            </p>

                            <div className="flex w-full flex-col gap-3 sm:flex-row">
                                <Button
                                    variant="outline"
                                    onClick={onClose}
                                    className="font-texte flex-1 rounded-xl border-white/20 hover:bg-white/10"
                                >
                                    ANNULER
                                </Button>
                                <Button
                                    onClick={onConfirm}
                                    className="font-texte bg-destructive hover:bg-destructive/80 flex-1 rounded-xl text-white shadow-[0_0_15px_rgba(255,42,95,0.5)]"
                                >
                                    CONFIRMER
                                </Button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
