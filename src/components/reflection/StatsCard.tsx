import type { TypingStats } from "@/types";

interface StatsCardProps {
  stats: TypingStats;
}

export function StatsCard({ stats }: StatsCardProps) {
  const values = [
    { label: "PPM", value: stats.wpm.toString() },
    { label: "CPM", value: stats.cpm.toString() },
    { label: "Precisión", value: `${stats.accuracy}%` },
    { label: "Tiempo", value: `${stats.elapsedSeconds.toFixed(1)} s` },
  ];

  return (
    <div className="stats-card" id="metrics">
      {values.map(({ label, value }) => (
        <div className="stats-card__item dim" key={label}>
          {label}<b className="stats-card__value">{value}</b>
        </div>
      ))}
    </div>
  );
}
