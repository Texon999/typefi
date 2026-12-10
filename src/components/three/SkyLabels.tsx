"use client";

import { useEffect, useRef, useState } from "react";
import { CONSTELLATIONS } from "@/components/three/sky/constellations";
import { subscribeToConstellation } from "@/lib/skySignals";

interface ActiveLabel {
  index: number;
  key: number;
}

/** Nombres que aparecen junto a cada constelación cuando el cielo la enciende. */
export function SkyLabels() {
  const [labels, setLabels] = useState<ActiveLabel[]>([]);
  const timers = useRef(new Map<number, number>());

  useEffect(() => {
    const pending = timers.current;
    const unsubscribe = subscribeToConstellation((index) => {
      setLabels((current) => [...current.filter((label) => label.index !== index), { index, key: Date.now() }]);
      const previous = pending.get(index);
      if (previous) window.clearTimeout(previous);
      pending.set(index, window.setTimeout(() => {
        setLabels((current) => current.filter((label) => label.index !== index));
        pending.delete(index);
      }, 3600));
    });
    return () => {
      unsubscribe();
      pending.forEach((timer) => window.clearTimeout(timer));
      pending.clear();
    };
  }, []);

  return (
    <>
      {labels.map((label) => {
        const constellation = CONSTELLATIONS[label.index];
        if (!constellation) return null;
        return (
          <div
            key={`${label.index}-${label.key}`}
            className="sky-label"
            style={{ left: `${constellation.label[0] * 100}%`, top: `${constellation.label[1] * 100}%` }}
            aria-hidden="true"
          >
            {constellation.name}
          </div>
        );
      })}
    </>
  );
}
