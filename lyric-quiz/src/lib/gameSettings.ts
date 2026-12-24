export type FillyricsDifficulty = 'normal' | 'hard' | 'expert';

export interface FillyricsSettings {
    difficulty: FillyricsDifficulty;
    songCount: 5 | 10 | 15;
}

export interface BlindTestSettings {
    songCount: 10 | 20 | 30;
    answerTime: 15 | 20 | 30;
}

export const DEFAULT_FILLYRICS_SETTINGS: FillyricsSettings = {
    difficulty: 'normal',
    songCount: 10,
};
export const DEFAULT_BLINDTEST_SETTINGS: BlindTestSettings = { songCount: 20, answerTime: 20 };

export const DIFFICULTY_LABELS: Record<FillyricsDifficulty, string> = {
    normal: 'Normal',
    hard: 'Difficile',
    expert: 'Expert',
};

const asRecord = (raw: unknown): Record<string, unknown> =>
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};

const pick = <T extends number>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.find((a) => a === value) ?? fallback;

export const parseFillyricsSettings = (raw: unknown): FillyricsSettings => {
    const r = asRecord(raw);
    const difficulty: FillyricsDifficulty =
        r.difficulty === 'normal' || r.difficulty === 'hard' || r.difficulty === 'expert'
            ? r.difficulty
            : DEFAULT_FILLYRICS_SETTINGS.difficulty;
    return {
        difficulty,
        songCount: pick(r.songCount, [5, 10, 15] as const, DEFAULT_FILLYRICS_SETTINGS.songCount),
    };
};

export const parseBlindTestSettings = (raw: unknown): BlindTestSettings => {
    const r = asRecord(raw);
    return {
        songCount: pick(r.songCount, [10, 20, 30] as const, DEFAULT_BLINDTEST_SETTINGS.songCount),
        answerTime: pick(
            r.answerTime,
            [15, 20, 30] as const,
            DEFAULT_BLINDTEST_SETTINGS.answerTime
        ),
    };
};

export const describeFillyricsSettings = (s: FillyricsSettings): string =>
    `${DIFFICULTY_LABELS[s.difficulty]} · ${s.songCount} titres en ligne`;

export const describeBlindTestSettings = (s: BlindTestSettings): string =>
    `${s.songCount} titres · ${s.answerTime} s`;

export type AllyricsChrono = 'normal' | 'fast' | 'none';

export const CHRONO_LABELS: Record<AllyricsChrono, string> = {
    normal: 'Normal',
    fast: 'Rapide',
    none: 'Sans limite',
};

export const parseAllyricsChrono = (raw: unknown): AllyricsChrono =>
    raw === 'fast' || raw === 'none' ? raw : 'normal';
