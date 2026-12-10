"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { phrases } from "@/data/phrases";
import { calculateStats, getWordRanges, normalizeText, sameCharacter } from "@/lib/utils";
import type { CategoryFilterValue, Phrase, TypingStats, TypingVisualEvents } from "@/types";

const EMPTY_EVENTS: TypingVisualEvents = {
  correctCharacter: 0,
  incorrectCharacter: 0,
  completedWord: 0,
  completedPhrase: 0,
  accuracy: 100,
};

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function takeNextPhrase(pool: readonly Phrase[], previousId: string | null, remainingIds: string[]) {
  const poolIds = new Set(pool.map((phrase) => phrase.id));
  let queue = remainingIds.filter((id) => poolIds.has(id));

  if (queue.length === 0) {
    const nextCycle = previousId && pool.length > 1
      ? pool.filter((phrase) => phrase.id !== previousId)
      : pool;
    queue = shuffle(nextCycle).map((phrase) => phrase.id);
  }

  const [id, ...remaining] = queue;
  return { id: id ?? pool[0]?.id ?? phrases[0].id, remaining };
}

export function useTypingEngine() {
  const [category, setCategory] = useState<CategoryFilterValue>("Todas");
  const [phraseId, setPhraseId] = useState(phrases[0].id);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [attempts, setAttempts] = useState(0);
  const [errors, setErrors] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [visualEvents, setVisualEvents] = useState<TypingVisualEvents>(EMPTY_EVENTS);
  const inputRef = useRef<HTMLInputElement>(null);
  const typedRef = useRef("");
  const startRef = useRef<number | null>(null);
  const attemptsRef = useRef(0);
  const errorsRef = useRef(0);
  const completeRef = useRef(false);
  const completedWordsRef = useRef(new Set<number>());
  const previousPhraseId = useRef("");
  const remainingPhraseIds = useRef<string[]>([]);
  const randomizedInitialPhrase = useRef(false);

  const filteredPhrases = useMemo(
    () => (category === "Todas" ? phrases : phrases.filter((phrase) => phrase.category === category)),
    [category],
  );
  const phrase: Phrase = filteredPhrases.find((item) => item.id === phraseId) ?? filteredPhrases[0] ?? phrases[0];
  const targetCharacters = useMemo(() => Array.from(phrase.text), [phrase.text]);
  const wordRanges = useMemo(() => getWordRanges(phrase.text), [phrase.text]);
  const elapsedSeconds = startedAt === null ? 0 : Math.max(0, (now - startedAt) / 1000);
  const stats: TypingStats = useMemo(
    () => calculateStats({ typed, target: phrase.text, elapsedSeconds, attempts, errors }),
    [typed, phrase.text, elapsedSeconds, attempts, errors],
  );

  const reset = useCallback(() => {
    typedRef.current = "";
    startRef.current = null;
    attemptsRef.current = 0;
    errorsRef.current = 0;
    completeRef.current = false;
    completedWordsRef.current.clear();
    setTyped("");
    setStartedAt(null);
    setNow(Date.now());
    setAttempts(0);
    setErrors(0);
    setCompleted(false);
    setVisualEvents(EMPTY_EVENTS);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    if (randomizedInitialPhrase.current) return;
    randomizedInitialPhrase.current = true;
    const next = takeNextPhrase(filteredPhrases, null, []);
    remainingPhraseIds.current = next.remaining;
    setPhraseId(next.id);
  }, [filteredPhrases]);

  useEffect(() => {
    if (previousPhraseId.current !== phrase.id) {
      previousPhraseId.current = phrase.id;
      reset();
    }
  }, [phrase.id, reset]);

  useEffect(() => {
    if (startedAt === null || completed) return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [startedAt, completed]);

  const handleInput = useCallback(
    (rawValue: string) => {
      if (completeRef.current) return;
      const normalized = Array.from(normalizeText(rawValue)).slice(0, targetCharacters.length).join("");
      const nextTyped = normalized.replace(/[´`¨^~]$/u, "");
      const previousCharacters = Array.from(typedRef.current);
      const nextCharacters = Array.from(nextTyped);
      const target = targetCharacters;
      const firstInput = nextCharacters.length > 0 && startRef.current === null;
      if (firstInput) {
        const timestamp = Date.now();
        startRef.current = timestamp;
        setStartedAt(timestamp);
      }

      let added = 0;
      let addedErrors = 0;
      for (let index = previousCharacters.length; index < nextCharacters.length; index += 1) {
        added += 1;
        if (!sameCharacter(nextCharacters[index], target[index] ?? "")) addedErrors += 1;
      }
      if (added > 0) {
        attemptsRef.current += added;
        errorsRef.current += addedErrors;
        setAttempts(attemptsRef.current);
        setErrors(errorsRef.current);
        if (added > addedErrors) {
          setVisualEvents((events) => ({ ...events, correctCharacter: events.correctCharacter + 1 }));
        }
        if (addedErrors > 0) {
          setVisualEvents((events) => ({ ...events, incorrectCharacter: events.incorrectCharacter + addedErrors }));
        }
      }

      typedRef.current = nextTyped;
      setTyped(nextTyped);

      for (let index = 0; index < wordRanges.length - 1; index += 1) {
        const range = wordRanges[index];
        if (completedWordsRef.current.has(index) || range.end > nextCharacters.length) continue;
        const wordIsCorrect = target.slice(range.start, range.end).every((character, offset) =>
          sameCharacter(nextCharacters[range.start + offset] ?? "", character),
        );
        if (wordIsCorrect) {
          completedWordsRef.current.add(index);
          setVisualEvents((events) => ({ ...events, completedWord: events.completedWord + 1 }));
        }
      }

      // Solo se da por completada cuando todas las letras coinciden: si queda
      // algún error, el texto se detiene al final y hay que corregirlo.
      const fullyCorrect =
        nextCharacters.length >= target.length &&
        nextCharacters.every((character, index) => sameCharacter(character, target[index] ?? ""));
      if (fullyCorrect) {
        completeRef.current = true;
        setCompleted(true);
        const accuracy = attemptsRef.current > 0
          ? Math.round(((attemptsRef.current - errorsRef.current) / attemptsRef.current) * 100)
          : 100;
        setVisualEvents((events) => ({ ...events, completedPhrase: events.completedPhrase + 1, accuracy }));
      }
    },
    [targetCharacters, wordRanges],
  );

  const handleCategoryChange = useCallback((nextCategory: CategoryFilterValue) => {
    const nextPool = nextCategory === "Todas" ? phrases : phrases.filter((item) => item.category === nextCategory);
    const next = takeNextPhrase(nextPool, phrase.id, []);
    remainingPhraseIds.current = next.remaining;
    setCategory(nextCategory);
    setPhraseId(next.id);
  }, [phrase.id]);

  const nextPhrase = useCallback(() => {
    const next = takeNextPhrase(filteredPhrases, phrase.id, remainingPhraseIds.current);
    remainingPhraseIds.current = next.remaining;
    setPhraseId(next.id);
  }, [filteredPhrases, phrase.id]);

  return {
    category,
    phrase,
    typed,
    stats,
    completed,
    visualEvents,
    inputRef,
    handleInput,
    handleCategoryChange,
    repeatPhrase: reset,
    nextPhrase,
  };
}
