import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import UserMenuButton from '../../components/layout/UserMenuButton.tsx';

// Les Icônes SVG Personnalisées
import AscensionIcon from '@/components/icons/MarathonIcon.tsx';
import SurvivalIcon from '@/components/icons/SurvivalIcon';
import BuzzerIcon from '@/components/icons/BuzzerIcon';

export default function HubScreen() {
    const navigate = useNavigate();

    // --- ÉTATS D'ANIMATION ALLYRICS ---
    const [alAnimState, setAlAnimState] = useState<'idle' | 'typing' | 'found' | 'fading'>('idle');
    const [typedText, setTypedText] = useState('');
    const targetWord = 'ALLyrics';

    // --- ÉTATS D'ANIMATION FILLYRICS (Simplifié) ---
    const [filAnimState, setFilAnimState] = useState<'idle' | 'impact' | 'fading'>('idle');

    // --- ÉTATS D'ANIMATION BLINDLYRICS (Simplifié) ---
    const [btAnimState, setBtAnimState] = useState<'idle' | 'ready' | 'smash' | 'fading'>('idle');

    // 1. GESTION DU CLIC : ALLYRICS (Le Marathon)
    const handleAllyricsClick = (e: React.MouseEvent) => {
        e.preventDefault();
        setAlAnimState('typing');
        setTypedText('');
        let currentLength = 0;
        const typingInterval = setInterval(() => {
            currentLength++;
            setTypedText(targetWord.slice(0, currentLength));
            if (currentLength === targetWord.length) {
                clearInterval(typingInterval);
                setTimeout(() => setAlAnimState('found'), 150);
                setTimeout(() => setAlAnimState('fading'), 1000);
                setTimeout(() => navigate('/mode/allyrics/solo/search'), 1800);
            }
        }, 100);
    };

    // 2. GESTION DU CLIC : FILLYRICS (L'Impact Direct)
    const handleFillyricsClick = (e: React.MouseEvent) => {
        e.preventDefault();
        // On affiche directement le tampon !
        setFilAnimState('impact');
        setTimeout(() => setFilAnimState('fading'), 800);
        setTimeout(() => navigate('/mode/fillyrics'), 1200);
    };

    // 3. GESTION DU CLIC : BLINDLYRICS (Le Buzzer Épuré)
    const handleBlindTestClick = (e: React.MouseEvent) => {
        e.preventDefault();
        setBtAnimState('ready');

        // Le bouton apparaît, puis est frappé
        setTimeout(() => setBtAnimState('smash'), 400);
        // Au lieu du glitch, on fait juste disparaître l'animation proprement
        setTimeout(() => setBtAnimState('fading'), 800);
        setTimeout(() => navigate('/mode/blindtest'), 1200);
    };

    return (
        <>
            {/* ========================================================= */}
            {/* 🌬️ OVERLAY D'ANIMATION : ALLYRICS */}
            {/* ========================================================= */}
            {alAnimState !== 'idle' && (
                <div
                    className={`fixed inset-0 z-50 flex items-center justify-center transition-colors duration-700 ${alAnimState === 'fading' ? 'bg-background' : 'bg-background/90 backdrop-blur-sm'}`}
                >
                    <div
                        className={`flex flex-col items-center transition-all duration-700 ease-out ${alAnimState === 'fading' ? 'scale-110 tracking-[1em] opacity-0' : 'scale-100 tracking-normal opacity-100'}`}
                    >
                        <span className="font-texte mb-4 animate-pulse text-sm tracking-widest text-white/50 uppercase">
                            {alAnimState === 'typing' ? 'Recherche en cours...' : 'Prêt.'}
                        </span>
                        <div className="flex h-20 items-center justify-center gap-1 text-4xl md:text-6xl">
                            {alAnimState === 'typing' ? (
                                <span className="bg-secondary/10 text-secondary border-secondary inline-block min-w-[60px] animate-pulse rounded border-b-4 px-4 py-2 text-center font-bold shadow-[0_0_20px_rgba(64,201,255,0.4)]">
                                    {typedText || '_'}
                                    <span className="opacity-30">
                                        {'_'.repeat(targetWord.length - typedText.length)}
                                    </span>
                                </span>
                            ) : (
                                <span className="font-texte animate-pop-word text-secondary inline-block rounded border-b-4 border-transparent bg-transparent px-4 py-2 font-bold [text-shadow:0_0_15px_rgba(64,201,255,0.8)]">
                                    {targetWord}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ========================================================= */}
            {/* 💥 OVERLAY D'ANIMATION : FILLYRICS (Épuré) */}
            {/* ========================================================= */}
            {filAnimState !== 'idle' && (
                <div
                    className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden transition-colors duration-500 ${filAnimState === 'fading' ? 'bg-background' : 'bg-background/90 backdrop-blur-sm'}`}
                >
                    <div
                        className={`absolute z-10 flex items-center justify-center transition-all duration-300 ease-out ${filAnimState === 'fading' ? 'scale-125 opacity-0' : 'scale-100 opacity-100'}`}
                    >
                        <div
                            className="animate-in zoom-in-[3] font-titre -rotate-6 rounded-xl border-4 border-[#4ade80] bg-black/40 px-8 py-4 text-6xl text-[#4ade80] drop-shadow-[0_0_40px_rgba(74,222,128,0.8)] backdrop-blur-sm duration-150 md:text-8xl"
                            style={{
                                boxShadow:
                                    'inset 0 0 20px rgba(74,222,128,0.5), 0 0 50px rgba(74,222,128,0.8)',
                            }}
                        >
                            CONTRAT
                            <br />
                            <span className="text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.8)]">
                                ACCEPTÉ
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* ========================================================= */}
            {/* 🚨 OVERLAY D'ANIMATION : BLINDLYRICS (Buzzer Épuré) */}
            {/* ========================================================= */}
            {btAnimState !== 'idle' && (
                <div
                    className={`bg-background/95 fixed inset-0 z-50 flex items-center justify-center overflow-hidden backdrop-blur-md transition-colors duration-200`}
                >
                    {/* Le Buzzer Central Uniquement */}
                    <div
                        className={`z-10 flex flex-col items-center justify-center transition-all duration-100 ease-out ${btAnimState === 'smash' || btAnimState === 'fading' ? 'translate-y-8 scale-95' : 'scale-100'} ${btAnimState === 'fading' ? 'scale-[1.5] opacity-0 duration-500' : 'opacity-100'}`}
                    >
                        <div className="relative flex items-center justify-center">
                            {/* Socle du buzzer */}
                            <div className="absolute top-10 h-16 w-56 rounded-[100%] border-b-8 border-zinc-950 bg-zinc-900 shadow-2xl" />
                            {/* Dôme Rouge */}
                            <div
                                className={`bg-destructive relative mx-auto w-40 rounded-t-[100px] rounded-b-[20px] shadow-[inset_0_-10px_20px_rgba(0,0,0,0.5),_0_0_30px_rgba(255,42,95,0.8)] transition-all duration-75 ${btAnimState === 'smash' || btAnimState === 'fading' ? 'h-8 translate-y-6' : 'h-24 translate-y-0'}`}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* ========================================================= */}
            {/* 🏠 LE RESTE DE LA PAGE HUB STANDARD */}
            {/* ========================================================= */}
            <div className="bg-background text-foreground selection:bg-primary selection:text-primary-foreground relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4 font-sans md:p-6">
                <div className="absolute top-4 right-4 z-20 flex items-center gap-3 md:top-6 md:right-6 md:gap-4">
                    <UserMenuButton />
                </div>

                <div className="bg-primary/20 pointer-events-none absolute top-1/4 left-1/4 h-96 w-96 rounded-full blur-[120px]" />
                <div className="bg-secondary/20 pointer-events-none absolute right-1/4 bottom-1/4 h-96 w-96 rounded-full blur-[120px]" />

                <div className="animate-in fade-in slide-in-from-bottom-8 relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center text-center duration-700">
                    <h1 className="font-titre titre-neon-primary mb-16 text-6xl tracking-widest drop-shadow-[0_0_20px_rgba(232,28,255,0.4)] sm:text-7xl md:text-9xl">
                        NOLYRICS
                    </h1>

                    <div className="grid w-full max-w-5xl grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
                        {/* CARTE 1 : ALLyrics */}
                        <a
                            href="/mode/allyrics/solo/search"
                            onClick={handleAllyricsClick}
                            className="group hover:border-primary/50 relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/5 to-white/0 p-8 shadow-[0_8px_32px_rgba(0,0,0,0.3)] backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_0_40px_rgba(232,28,255,0.3)] md:p-10"
                        >
                            <div className="from-primary/20 absolute inset-0 bg-gradient-to-br to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                            <div className="absolute -top-6 -right-6 w-48 opacity-70 transition-transform duration-700 group-hover:scale-110 group-hover:opacity-100 md:w-56">
                                <AscensionIcon />
                            </div>
                            <div className="relative z-10 mt-24 flex flex-col items-start text-left md:mt-32">
                                <div className="mb-4 flex flex-wrap gap-2">
                                    <span className="font-texte bg-primary/20 text-primary border-primary/30 rounded-full border px-3 py-1 text-xs font-bold tracking-wider uppercase">
                                        Endurance
                                    </span>
                                    <span className="font-texte rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-white uppercase">
                                        100% Paroles
                                    </span>
                                </div>
                                <h2 className="font-titre mb-2 text-4xl text-white drop-shadow-md md:text-5xl">
                                    ALLyrics
                                </h2>
                                <p className="text-muted-foreground font-texte text-base leading-relaxed transition-colors group-hover:text-white/90">
                                    Le marathon ultime. Retrouve l'intégralité des paroles, mot pour
                                    mot. Seuls les plus tenaces verront la ligne d'arrivée.
                                </p>
                            </div>
                        </a>

                        {/* CARTE 2 : FILLyrics */}
                        <a
                            href="/mode/fillyrics"
                            onClick={handleFillyricsClick}
                            className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/5 to-white/0 p-8 shadow-[0_8px_32px_rgba(0,0,0,0.3)] backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:border-[#4ade80]/50 hover:shadow-[0_0_40px_rgba(74,222,128,0.2)] md:p-10"
                        >
                            <div className="absolute inset-0 bg-gradient-to-br from-[#4ade80]/10 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                            <div className="absolute -top-6 -right-6 w-48 opacity-70 transition-transform duration-700 group-hover:scale-110 group-hover:opacity-100 md:w-56">
                                <SurvivalIcon />
                            </div>
                            <div className="relative z-10 mt-24 flex flex-col items-start text-left md:mt-32">
                                <div className="mb-4 flex flex-wrap gap-2">
                                    <span className="font-texte rounded-full border border-[#4ade80]/30 bg-[#4ade80]/20 px-3 py-1 text-xs font-bold tracking-wider text-[#4ade80] uppercase">
                                        Survie
                                    </span>
                                    <span className="font-texte rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-white uppercase">
                                        Texte à Trous
                                    </span>
                                </div>
                                <h2 className="font-titre mb-2 text-4xl text-white drop-shadow-md md:text-5xl">
                                    FILLyrics
                                </h2>
                                <p className="text-muted-foreground font-texte text-base leading-relaxed transition-colors group-hover:text-white/90">
                                    La musique s'arrête, à toi de remplir les trous. Enchaîne les
                                    contrats avant que le temps ne s'écoule.
                                </p>
                            </div>
                        </a>

                        {/* CARTE 3 : BLINDLyrics */}
                        <a
                            href="/mode/blindtest"
                            onClick={handleBlindTestClick}
                            className="group hover:border-destructive/50 relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/5 to-white/0 p-8 shadow-[0_8px_32px_rgba(0,0,0,0.3)] backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_0_40px_rgba(255,42,95,0.3)] md:p-10"
                        >
                            <div className="from-destructive/20 absolute inset-0 bg-gradient-to-br to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                            <div className="absolute -top-6 -right-6 w-48 opacity-70 transition-transform duration-700 group-hover:scale-110 group-hover:opacity-100 md:w-56">
                                <BuzzerIcon />
                            </div>

                            <div className="relative z-10 mt-24 flex flex-col items-start text-left md:mt-32">
                                <div className="mb-4 flex flex-wrap gap-2">
                                    <span className="font-texte bg-destructive/20 text-destructive border-destructive/30 rounded-full border px-3 py-1 text-xs font-bold tracking-wider uppercase">
                                        Réflexes
                                    </span>
                                    <span className="font-texte rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-white uppercase">
                                        Multijoueur
                                    </span>
                                </div>
                                <h2 className="font-titre mb-2 text-4xl text-white drop-shadow-md md:text-5xl">
                                    BLIND TEST
                                </h2>
                                <p className="text-muted-foreground font-texte text-base leading-relaxed transition-colors group-hover:text-white/90">
                                    Le classique indémodable. Sois le premier à buzzer pour écraser
                                    tes adversaires en ligne.
                                </p>
                            </div>
                        </a>
                    </div>
                </div>
            </div>
        </>
    );
}
