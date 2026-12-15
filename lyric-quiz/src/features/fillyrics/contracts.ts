export const MAX_CONTRACTS = 5;
export const CONTRACT_TIME = 30;
export const DAMAGED_TIME = 20;

const STREAK_FOR_REGAIN = 3;

export interface ContractState {
    contracts: number[];
    streak: number;
    level: number;
}

export type RoundOutcome = 'kept' | 'repaired' | 'damaged' | 'lost' | 'regained';

export const createContractState = (): ContractState => ({
    contracts: Array.from({ length: MAX_CONTRACTS }, () => CONTRACT_TIME),
    streak: 0,
    level: 0,
});

export const isNearMiss = (scorePercent: number, thresholdPercent: number): boolean =>
    scorePercent >= thresholdPercent / 2;

export const getDifficulty = (level: number) => ({
    targetWordCount: Math.min(5 + Math.floor(level / 2), 12),
    thresholdPercent: Math.min(30 + 5 * level, 75),
});

export const applyRoundResult = (
    s: ContractState,
    r: { won: boolean; foundWords: number; totalWords: number; thresholdPercent: number }
): { state: ContractState; outcome: RoundOutcome } => {
    const [head, ...rest] = s.contracts;
    const wasDamaged = head !== undefined && head < CONTRACT_TIME;

    if (r.won) {
        const perfect = r.totalWords > 0 && r.foundWords >= r.totalWords;
        let streak = s.streak + (perfect ? 2 : 1);
        const contracts = [CONTRACT_TIME, ...rest];
        let outcome: RoundOutcome = wasDamaged ? 'repaired' : 'kept';
        if (streak >= STREAK_FOR_REGAIN) {
            if (contracts.length < MAX_CONTRACTS) {
                contracts.push(CONTRACT_TIME);
                outcome = 'regained';
            }
            streak = 0;
        }
        return { state: { contracts, streak, level: s.level + 1 }, outcome };
    }

    const scorePercent = r.totalWords > 0 ? (r.foundWords / r.totalWords) * 100 : 0;
    if (!wasDamaged && r.foundWords >= 1 && isNearMiss(scorePercent, r.thresholdPercent)) {
        return {
            state: {
                contracts: [DAMAGED_TIME, ...rest],
                streak: 0,
                level: Math.max(0, s.level - 1),
            },
            outcome: 'damaged',
        };
    }

    return {
        state: { contracts: rest, streak: 0, level: Math.max(0, s.level - 2) },
        outcome: 'lost',
    };
};
