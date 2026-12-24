import { FillyricsDifficulty } from '@/lib/gameSettings';

export const CHOICE_TIME = 20;

export interface FillyricsRules {
    maxContracts: number;
    intactTime: number;
    damagedTime: number;
    wordsBase: number;
    wordsMax: number;
    thresholdBase: number;
    thresholdMax: number;
    regainStreak: number | null;
    skips: number;
}

const RULES: Record<FillyricsDifficulty, FillyricsRules> = {
    normal: {
        maxContracts: 3,
        intactTime: 30,
        damagedTime: 20,
        wordsBase: 6,
        wordsMax: 12,
        thresholdBase: 50,
        thresholdMax: 80,
        regainStreak: 4,
        skips: 5,
    },
    hard: {
        maxContracts: 3,
        intactTime: 25,
        damagedTime: 18,
        wordsBase: 8,
        wordsMax: 12,
        thresholdBase: 60,
        thresholdMax: 90,
        regainStreak: 5,
        skips: 3,
    },
    expert: {
        maxContracts: 2,
        intactTime: 20,
        damagedTime: 15,
        wordsBase: 10,
        wordsMax: 12,
        thresholdBase: 70,
        thresholdMax: 90,
        regainStreak: null,
        skips: 1,
    },
};

export const getRules = (difficulty: FillyricsDifficulty): FillyricsRules => RULES[difficulty];

export interface ContractState {
    contracts: number[];
    streak: number;
    level: number;
}

export type RoundOutcome = 'kept' | 'repaired' | 'damaged' | 'lost' | 'regained';

export const createContractState = (difficulty: FillyricsDifficulty): ContractState => {
    const rules = getRules(difficulty);
    return {
        contracts: Array.from({ length: rules.maxContracts }, () => rules.intactTime),
        streak: 0,
        level: 0,
    };
};

export const getDifficulty = (level: number, difficulty: FillyricsDifficulty) => {
    const rules = getRules(difficulty);
    return {
        targetWordCount: Math.min(rules.wordsBase + Math.floor(level / 2), rules.wordsMax),
        thresholdPercent: Math.min(rules.thresholdBase + 5 * level, rules.thresholdMax),
    };
};

const wordsNeeded = (totalWords: number, thresholdPercent: number): number => {
    for (let n = 0; n <= totalWords; n++) {
        if (Math.round((n / totalWords) * 100) >= thresholdPercent) return n;
    }
    return totalWords + 1;
};

export const isNearMiss = (
    foundWords: number,
    totalWords: number,
    thresholdPercent: number
): boolean => {
    if (totalWords <= 0 || foundWords < 1) return false;
    const needed = wordsNeeded(totalWords, thresholdPercent);
    return foundWords < needed && foundWords >= Math.ceil(needed * 0.6);
};

export const applyRoundResult = (
    s: ContractState,
    r: { won: boolean; foundWords: number; totalWords: number; thresholdPercent: number },
    difficulty: FillyricsDifficulty
): { state: ContractState; outcome: RoundOutcome } => {
    const rules = getRules(difficulty);
    const [head, ...rest] = s.contracts;
    const wasDamaged = head !== undefined && head < rules.intactTime;

    if (r.won) {
        const perfect = r.totalWords > 0 && r.foundWords >= r.totalWords;
        let streak = s.streak + (perfect ? 2 : 1);
        const contracts = [rules.intactTime, ...rest];
        let outcome: RoundOutcome = wasDamaged ? 'repaired' : 'kept';
        if (rules.regainStreak !== null && streak >= rules.regainStreak) {
            if (contracts.length < rules.maxContracts) {
                contracts.push(rules.intactTime);
                outcome = 'regained';
            }
            streak = 0;
        }
        return { state: { contracts, streak, level: s.level + 1 }, outcome };
    }

    if (!wasDamaged && isNearMiss(r.foundWords, r.totalWords, r.thresholdPercent)) {
        return {
            state: { contracts: [rules.damagedTime, ...rest], streak: 0, level: s.level },
            outcome: 'damaged',
        };
    }

    return {
        state: { contracts: rest, streak: 0, level: Math.max(0, s.level - 1) },
        outcome: 'lost',
    };
};
