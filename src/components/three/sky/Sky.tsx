"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { PhraseCategory, TypingVisualEvents } from "@/types";
import type { SkyDirector } from "./SkyDirector";

interface SkyProps {
  director: SkyDirector;
  category: PhraseCategory;
  speed: number;
  events: TypingVisualEvents;
  text: string;
  caretPoint: RefObject<{ x: number; y: number }>;
  staticMode: boolean;
}

function caretWorld(): { x: number; y: number } {
  const caret = document.querySelector<HTMLElement>(".typing-caret");
  if (!caret) return { x: 0, y: 0 };
  const rect = caret.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2 - window.innerWidth / 2,
    y: window.innerHeight / 2 - (rect.top + rect.height / 2),
  };
}

/** Ajusta la cámara ortográfica para que 1 unidad del mundo = 1 píxel CSS. */
export function CameraRig() {
  const { camera, size } = useThree();

  useEffect(() => {
    const ortho = camera as unknown as {
      left: number;
      right: number;
      top: number;
      bottom: number;
      near: number;
      far: number;
      updateProjectionMatrix: () => void;
    };
    ortho.left = -size.width / 2;
    ortho.right = size.width / 2;
    ortho.top = size.height / 2;
    ortho.bottom = -size.height / 2;
    ortho.near = -200;
    ortho.far = 200;
    ortho.updateProjectionMatrix();
  }, [camera, size]);

  return null;
}

export function Sky({ director, category, speed, events, text, caretPoint, staticMode }: SkyProps) {
  const { scene, size, gl } = useThree();
  const previous = useRef({ ...events });
  const speedRef = useRef(speed);

  useEffect(() => {
    scene.add(director.group);
    return () => {
      scene.remove(director.group);
    };
  }, [scene, director]);

  useEffect(() => {
    director.resize(size.width, size.height, gl.getPixelRatio());
  }, [director, size, gl]);

  useEffect(() => {
    director.setPalette(category);
  }, [director, category]);

  useEffect(() => {
    speedRef.current = speed;
    director.setSpeed(speed);
  }, [director, speed]);

  useEffect(() => {
    const updateMask = () => {
      const area = document.querySelector<HTMLElement>(".typing-area");
      if (!area) return;
      const rect = area.getBoundingClientRect();
      director.setMask(
        rect.left + rect.width / 2 - window.innerWidth / 2,
        window.innerHeight / 2 - (rect.top + rect.height / 2),
        rect.width / 2,
        rect.height / 2,
      );
    };
    updateMask();
    const timer = window.setTimeout(updateMask, 120);
    window.addEventListener("resize", updateMask);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", updateMask);
    };
  }, [director, text, size]);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      director.setPointer(event.clientX / window.innerWidth - 0.5, 0.5 - event.clientY / window.innerHeight);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [director]);

  useFrame((_, delta) => {
    if (staticMode) return;
    director.update(Math.min(delta, 0.1));

    const last = previous.current;
    const point = caretPoint.current;
    const caret = point.x !== 0 || point.y !== 0 ? point : caretWorld();
    if (events.completedPhrase < last.completedPhrase) {
      director.cancelFinale();
    }
    if (events.correctCharacter > last.correctCharacter) {
      director.onLetter(caret.x, caret.y);
    }
    if (events.incorrectCharacter > last.incorrectCharacter) {
      director.onError(caret.x, caret.y);
    }
    if (events.completedWord > last.completedWord) {
      director.onWord(caret.x, caret.y);
    }
    if (events.completedPhrase > last.completedPhrase) {
      director.onPhrase(events.accuracy);
    }
    previous.current = { ...events };
  });

  return null;
}
