"use client";

import { Component, useEffect, useState, type ReactNode, type RefObject } from "react";
import dynamic from "next/dynamic";
import type { PhraseCategory, TypingVisualEvents } from "@/types";

const SkyCanvas = dynamic(() => import("@/components/three/SkyCanvas"), {
  ssr: false,
  loading: () => null,
});

interface SceneCanvasProps {
  category: PhraseCategory;
  speed: number;
  events: TypingVisualEvents;
  text: string;
  caretPoint: RefObject<{ x: number; y: number }>;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface ErrorBoundaryState {
  failed: boolean;
}

class SceneErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function SceneCanvas({ category, speed, events, text, caretPoint }: SceneCanvasProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(query.matches);
    updatePreference();
    query.addEventListener("change", updatePreference);
    return () => query.removeEventListener("change", updatePreference);
  }, []);

  const fallback = <div className="sky-fallback" aria-hidden="true" />;

  return (
    <div className="scene-canvas" aria-hidden="true">
      <SceneErrorBoundary fallback={fallback}>
        <SkyCanvas category={category} speed={speed} events={events} text={text} caretPoint={caretPoint} staticMode={reducedMotion} />
      </SceneErrorBoundary>
    </div>
  );
}
