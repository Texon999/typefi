export const PHRASE_CATEGORIES = ["Literatura", "Filosofía", "Biblia"] as const;

export type PhraseCategory = (typeof PHRASE_CATEGORIES)[number];
export type CategoryFilterValue = PhraseCategory | "Todas";

export interface Phrase {
  id: string;
  category: PhraseCategory;
  author: string;
  source: string;
  text: string;
  reflection: string;
}

export interface TypingStats {
  wpm: number;
  cpm: number;
  accuracy: number;
  elapsedSeconds: number;
  correctCharacters: number;
  errors: number;
}

export interface TypingVisualEvents {
  correctCharacter: number;
  incorrectCharacter: number;
  completedWord: number;
  completedPhrase: number;
  accuracy: number;
}

export interface WordRange {
  start: number;
  end: number;
}
