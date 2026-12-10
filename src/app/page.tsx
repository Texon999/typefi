"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ClipboardEvent } from "react";
import { ReflectionModal } from "@/components/reflection/ReflectionModal";
import { SceneCanvas } from "@/components/three/SceneCanvas";
import { SkyLabels } from "@/components/three/SkyLabels";
import { CategoryFilter } from "@/components/typing/CategoryFilter";
import { MetricsHeader } from "@/components/typing/MetricsHeader";
import { TypingArea } from "@/components/typing/TypingArea";
import { use3DSpeed } from "@/hooks/use3DSpeed";
import { useTypingEngine } from "@/hooks/useTypingEngine";

export default function HomePage() {
  const {
    category,
    phrase,
    typed,
    stats,
    completed,
    visualEvents,
    inputRef,
    handleInput,
    handleCategoryChange,
    repeatPhrase,
    nextPhrase,
  } = useTypingEngine();
  const smoothedSpeed = use3DSpeed(stats.wpm);
  const [showModal, setShowModal] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const caretPoint = useRef({ x: 0, y: 0 });
  const stuck =
    !completed && Array.from(typed).length >= Array.from(phrase.text).length;

  // La posición se toma antes de que el cursor avance: así cada destello nace
  // justo donde se acaba de escribir, aunque el render vaya por detrás.
  const handleTypedInput = useCallback((value: string) => {
    const caret = document.querySelector<HTMLElement>(".typing-caret");
    if (caret) {
      const rect = caret.getBoundingClientRect();
      caretPoint.current = {
        x: rect.left + rect.width / 2 - window.innerWidth / 2,
        y: window.innerHeight / 2 - (rect.top + rect.height / 2),
      };
    }
    handleInput(value);
  }, [handleInput]);

  useEffect(() => {
    if (!completed) {
      setShowModal(false);
      return;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // El modal espera a que el estallido de la estrella se luzca antes de taparlo.
    const delay = reducedMotion ? 0 : Math.min(Array.from(phrase.text).length * 15 + 2000, 3300);
    const revealTimer = window.setTimeout(() => setShowModal(true), delay);
    return () => window.clearTimeout(revealTimer);
  }, [completed, phrase.text]);

  useEffect(() => {
    if (!showModal) {
      setCountdown(10);
      return;
    }

    let remaining = 10;
    setCountdown(remaining);
    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        nextPhrase();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showModal, nextPhrase]);

  useEffect(() => {
    const onGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        repeatPhrase();
        return;
      }
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && !completed) {
        const input = inputRef.current;
        if (input && document.activeElement !== input) {
          event.preventDefault();
          input.focus({ preventScroll: true });
          handleTypedInput(input.value + event.key);
        }
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [completed, handleTypedInput, inputRef, repeatPhrase]);

  const preventNavigationKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (/^(Arrow|Home|End)/u.test(event.key)) event.preventDefault();
  };
  const preventPaste = (event: ClipboardEvent<HTMLInputElement>) => event.preventDefault();

  return (
    <>
      <SceneCanvas
        category={phrase.category}
        speed={smoothedSpeed}
        events={visualEvents}
        text={phrase.text}
        caretPoint={caretPoint}
      />
      <SkyLabels />
      <main className="app-shell">
        <header className="app-header">
          <h1>Typefi</h1>
          <CategoryFilter value={category} label={phrase.author} onChange={handleCategoryChange} />
        </header>

        <section className="practice-panel" aria-label="Práctica de mecanografía">
          <MetricsHeader stats={stats} />
          <TypingArea
            text={phrase.text}
            typed={typed}
            completed={completed}
            inputRef={inputRef}
            onInput={handleTypedInput}
            onKeyDown={preventNavigationKeys}
            onPaste={preventPaste}
          />
          <div className="practice-source dim">
            {stuck ? (
              <span className="typing-hint" role="status">
                Corrige las letras en rojo para terminar la frase.
              </span>
            ) : (
              <>
                <span className="practice-source__author">{phrase.author}</span>
                <span aria-hidden="true"> · </span>
                <span>{phrase.source}</span>
              </>
            )}
          </div>
        </section>

        <footer className="app-footer">Respeta mayúsculas y acentos. Esc repite.</footer>
      </main>

      <ReflectionModal
        open={showModal}
        phrase={phrase}
        stats={stats}
        countdown={countdown}
        onRepeat={repeatPhrase}
        onNext={nextPhrase}
      />
    </>
  );
}
