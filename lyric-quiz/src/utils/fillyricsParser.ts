import { ParsedLyricsResult, Word } from '@/types';
import { normalizeWord } from '@/utils/lyricsParser';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export const createSeededRng = (seed: string): (() => number) => {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

export const parseFillyrics = (
    rawLyrics: string,
    targetWordCount: number = 5,
    rng: () => number = Math.random
): ParsedLyricsResult => {
    const cleanRaw = rawLyrics.replace(/\[.*?\]/g, '').replace(/\(.*?\)/g, '');
    const allLines = cleanRaw
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

    const allParsedLines: Word[][] = allLines
        .map((line) => {
            const spacedLine = line.replace(/(['’])/g, '$1 ');
            const rawWords = spacedLine.split(/\s+/);
            return rawWords
                .map((word) => ({
                    original: word,
                    normalized: normalizeWord(word),
                    isFound: true,
                    isHidden: false,
                }))
                .filter((w) => w.normalized.length > 0);
        })
        .filter((line) => line.length > 0);

    let totalHiddenWords = 0;
    let firstHiddenLineIndex = 0;
    let lastHiddenLineIndex = allParsedLines.length - 1;

    if (allParsedLines.length > 3) {
        const allWordsFlattened = allParsedLines.flatMap((line) => line.map((w) => w.normalized));

        const fullTextString = '|' + allWordsFlattened.join('|') + '|';

        const countSequenceOccurrences = (sequence: string[]) => {
            const sequenceString = '|' + sequence.join('|') + '|';

            return fullTextString.split(sequenceString).length - 1;
        };

        const eligibleWords: { lineIndex: number; wordIndex: number; normalized: string }[] = [];
        for (let i = 2; i < allParsedLines.length - 1; i++) {
            for (let j = 0; j < allParsedLines[i].length; j++) {
                eligibleWords.push({
                    lineIndex: i,
                    wordIndex: j,
                    normalized: allParsedLines[i][j].normalized,
                });
            }
        }

        if (eligibleWords.length >= targetWordCount) {
            const maxStartIndex = eligibleWords.length - targetWordCount;
            const validStartIndices: number[] = [];
            const fallbackStartIndices: number[] = [];

            for (let i = 0; i <= maxStartIndex; i++) {
                fallbackStartIndices.push(i);
                const sequence = eligibleWords
                    .slice(i, i + targetWordCount)
                    .map((w) => w.normalized);

                if (countSequenceOccurrences(sequence) === 1) {
                    validStartIndices.push(i);
                }
            }

            const pool = validStartIndices.length > 0 ? validStartIndices : fallbackStartIndices;
            const chosenStartIndex = pool[Math.floor(rng() * pool.length)];

            firstHiddenLineIndex = eligibleWords[chosenStartIndex].lineIndex;
            lastHiddenLineIndex = eligibleWords[chosenStartIndex + targetWordCount - 1].lineIndex;

            for (let i = 0; i < targetWordCount; i++) {
                const target = eligibleWords[chosenStartIndex + i];
                allParsedLines[target.lineIndex][target.wordIndex].isHidden = true;
                allParsedLines[target.lineIndex][target.wordIndex].isFound = false;
                totalHiddenWords++;
            }
        }
    }

    if (totalHiddenWords === 0 && allParsedLines.length > 0) {
        let wordsHidden = 0;
        firstHiddenLineIndex = allParsedLines.length - 1;
        lastHiddenLineIndex = 0;

        for (let i = allParsedLines.length - 2; i >= 0 && wordsHidden < targetWordCount; i--) {
            for (
                let j = allParsedLines[i].length - 1;
                j >= 0 && wordsHidden < targetWordCount;
                j--
            ) {
                allParsedLines[i][j].isHidden = true;
                allParsedLines[i][j].isFound = false;
                wordsHidden++;
                if (i < firstHiddenLineIndex) firstHiddenLineIndex = i;
                if (i > lastHiddenLineIndex) lastHiddenLineIndex = i;
            }
        }
        totalHiddenWords = wordsHidden;
    }

    const startSlice = Math.max(0, firstHiddenLineIndex - 2);
    const endSlice = Math.min(allParsedLines.length, lastHiddenLineIndex + 2);

    const finalSnippet = allParsedLines.slice(startSlice, endSlice);

    return {
        parsedLyrics: finalSnippet,
        totalWords: totalHiddenWords,
    };
};
