import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface VolumeState {
    volume: number;
    muted: boolean;
    setVolume: (volume: number) => void;
    toggleMute: () => void;
}

export const useVolumeStore = create<VolumeState>()(
    persist(
        (set) => ({
            volume: 0.7,
            muted: false,
            setVolume: (volume) => {
                const v = Math.min(1, Math.max(0, volume));
                set((s) => ({ volume: v, muted: v > 0 ? false : s.muted }));
            },
            toggleMute: () => set((s) => ({ muted: !s.muted })),
        }),
        { name: 'nolyrics_volume' }
    )
);

export const applyVolume = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    const { volume, muted } = useVolumeStore.getState();
    audio.volume = volume * volume;
    audio.muted = muted || volume === 0;
};
