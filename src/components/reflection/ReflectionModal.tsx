"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { StatsCard } from "@/components/reflection/StatsCard";
import type { Phrase, TypingStats } from "@/types";

interface ReflectionModalProps {
  open: boolean;
  phrase: Phrase;
  stats: TypingStats;
  countdown: number;
  onRepeat: () => void;
  onNext: () => void;
}

export function ReflectionModal({ open, phrase, stats, countdown, onRepeat, onNext }: ReflectionModalProps) {
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (open) nextButtonRef.current?.focus({ preventScroll: true });
  }, [open]);

  const medal = stats.accuracy === 100
    ? "Medalla de oro"
    : stats.accuracy >= 95
      ? "Medalla de plata"
      : "Medalla de bronce";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="reflection-overlay"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <motion.section
            className="reflection-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reflection-title"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.24 }}
          >
            <h2 id="reflection-title">{medal}</h2>
            <StatsCard stats={stats} />
            <blockquote className="reflection-quote">
              <span className="reflection-quote__text">{phrase.reflection}</span>
              <footer className="reflection-quote__attribution">
                <cite className="reflection-quote__author">{phrase.author}</cite>
                <span className="reflection-quote__source">{phrase.source}</span>
              </footer>
            </blockquote>
            <div className="reflection-actions">
              <button className="button" onClick={onRepeat} type="button">Repetir</button>
              <button className="button button--primary" onClick={onNext} ref={nextButtonRef} type="button">
                Siguiente ({countdown})
              </button>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
