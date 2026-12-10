"use client";

import { useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

interface CaretProps {
  containerRef: RefObject<HTMLDivElement | null>;
  charactersRef: RefObject<Array<HTMLSpanElement | null>>;
  position: number;
  text: string;
}

export function Caret({ containerRef, charactersRef, position, text }: CaretProps) {
  const [coordinates, setCoordinates] = useState({ x: 0, y: 0, height: 34 });
  const [idle, setIdle] = useState(true);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const characters = charactersRef.current;
    if (!container || characters.length === 0) return;

    const index = Math.min(position, characters.length - 1);
    const character = characters[index];
    if (!character) return;

    const containerRect = container.getBoundingClientRect();
    const characterRect = character.getBoundingClientRect();
    const atEnd = position >= characters.length;
    const x = (atEnd ? characterRect.right : characterRect.left) - containerRect.left;
    const y = characterRect.top - containerRect.top;
    setCoordinates({ x, y, height: characterRect.height });
    setIdle(false);
    const timer = window.setTimeout(() => setIdle(true), 900);
    return () => window.clearTimeout(timer);
  }, [containerRef, charactersRef, position, text]);

  return (
    <span
      className={`typing-caret${idle ? " typing-caret--idle" : ""}`}
      aria-hidden="true"
      style={{ transform: `translate3d(${coordinates.x}px, ${coordinates.y}px, 0)`, height: coordinates.height }}
    />
  );
}
