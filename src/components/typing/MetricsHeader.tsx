import type { TypingStats } from "@/types";

interface MetricsHeaderProps {
  stats: TypingStats;
}

export function MetricsHeader({ stats }: MetricsHeaderProps) {
  return (
    <div className="metrics-header dim" aria-label="Métricas de mecanografía" aria-live="off">
      {stats.wpm} PPM, {stats.cpm} CPM, {stats.accuracy}% de precisión, {Math.floor(stats.elapsedSeconds)} s
    </div>
  );
}
