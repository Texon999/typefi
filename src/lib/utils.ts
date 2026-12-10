import type { TypingStats, WordRange } from "@/types";

export function normalizeText(value: string): string {
  return value.normalize("NFC");
}

export function sameCharacter(a: string, b: string): boolean {
  return normalizeText(a).toLocaleLowerCase("es") === normalizeText(b).toLocaleLowerCase("es");
}

export function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function calculateStats({
  typed,
  target,
  elapsedSeconds,
  attempts,
  errors,
}: {
  typed: string;
  target: string;
  elapsedSeconds: number;
  attempts: number;
  errors: number;
}): TypingStats {
  const targetCharacters = Array.from(target);
  const typedCharacters = Array.from(typed);
  const correctCharacters = typedCharacters.reduce(
    (count, character, index) =>
      count + (sameCharacter(character, targetCharacters[index] ?? "") ? 1 : 0),
    0,
  );
  const minutes = Math.max(elapsedSeconds, 1) / 60;

  return {
    wpm: Math.round(correctCharacters / 5 / minutes),
    cpm: Math.round(correctCharacters / minutes),
    accuracy: attempts === 0 ? 100 : Math.max(0, Math.round(((attempts - errors) / attempts) * 100)),
    elapsedSeconds,
    correctCharacters,
    errors,
  };
}

export function getWordRanges(text: string): WordRange[] {
  const ranges: WordRange[] = [];
  const expression = /\S+\s*/gu;
  for (const match of text.matchAll(expression)) {
    const start = match.index ?? 0;
    ranges.push({ start, end: start + match[0].length });
  }
  return ranges;
}
