"use client";

import { useEffect, useRef, useState } from "react";

export function use3DSpeed(wpm: number): number {
  const [smoothedSpeed, setSmoothedSpeed] = useState(wpm);
  const currentSpeed = useRef(wpm);

  useEffect(() => {
    let frame = 0;
    let previousTime = 0;
    let active = true;

    const animate = (time: number) => {
      if (!active) return;
      const delta = previousTime === 0 ? 0.016 : Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      const easing = 1 - Math.exp(-delta * 3.4);
      currentSpeed.current += (wpm - currentSpeed.current) * easing;
      setSmoothedSpeed(currentSpeed.current);
      if (Math.abs(wpm - currentSpeed.current) > 0.12) {
        frame = requestAnimationFrame(animate);
      } else {
        currentSpeed.current = wpm;
        setSmoothedSpeed(wpm);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [wpm]);

  return smoothedSpeed;
}
