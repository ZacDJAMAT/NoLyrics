import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Volume1, Volume2, VolumeX } from 'lucide-react';

import { Slider } from '@/components/ui/slider';
import { useVolumeStore } from '@/stores/volume';

// Artist lobbies have a bottom bar as wide as the screen on mobile.
const LOBBY_PATHS = ['/mode/blindtest', '/mode/fillyrics'];

export default function VolumeControl() {
    const { pathname } = useLocation();
    const isLobby = LOBBY_PATHS.includes(pathname.replace(/\/$/, ''));
    const volume = useVolumeStore((s) => s.volume);
    const muted = useVolumeStore((s) => s.muted);
    const setVolume = useVolumeStore((s) => s.setVolume);
    const toggleMute = useVolumeStore((s) => s.toggleMute);

    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const handleOutside = (e: PointerEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('pointerdown', handleOutside);
        return () => document.removeEventListener('pointerdown', handleOutside);
    }, [isOpen]);

    const isSilent = muted || volume === 0;
    const Icon = isSilent ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

    const releaseFocus = () => {
        const active = document.activeElement;
        if (active instanceof HTMLElement && containerRef.current?.contains(active)) {
            active.blur();
        }
    };

    const handleIconClick = () => {
        if (window.matchMedia('(min-width: 640px)').matches) {
            toggleMute();
            releaseFocus();
            return;
        }
        setIsOpen((prev) => !prev);
    };

    return (
        <div
            ref={containerRef}
            className={`bg-card/60 fixed right-3 z-[60] flex items-center gap-2 rounded-full border border-white/10 p-1.5 shadow-lg backdrop-blur-md md:right-6 md:bottom-6 ${isLobby ? 'bottom-28' : 'bottom-5'}`}
        >
            <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleIconClick}
                aria-label={isSilent ? 'Réactiver le son' : 'Couper le son'}
                title={isSilent ? 'Réactiver le son' : 'Couper le son'}
                className="text-foreground flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-white/10"
            >
                <Icon className="h-5 w-5" />
            </button>
            <div className={`${isOpen ? 'flex' : 'hidden'} w-28 items-center pr-3 sm:flex`}>
                <Slider
                    aria-label="Volume"
                    min={0}
                    max={100}
                    step={1}
                    value={[muted ? 0 : Math.round(volume * 100)]}
                    onValueChange={([v]) => setVolume(v / 100)}
                    onValueCommit={releaseFocus}
                />
            </div>
            {isOpen && (
                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={toggleMute}
                    aria-label={isSilent ? 'Réactiver le son' : 'Couper le son'}
                    className="text-foreground/70 mr-1 text-xs sm:hidden"
                >
                    {isSilent ? 'Son' : 'Muet'}
                </button>
            )}
        </div>
    );
}
