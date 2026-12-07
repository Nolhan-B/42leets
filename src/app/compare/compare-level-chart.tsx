"use client";

import { useState } from "react";
import { levelAt, type XpHistoryPoint } from "@/domain/stats/xp-history";
import { formatDate, formatLevel } from "../_components/format";

const WIDTH = 640;
const HEIGHT = 240;
const MARGIN = { top: 16, right: 64, bottom: 24, left: 32 };
const DAY_MS = 86_400_000;
const ME = "var(--chart-series)";
const THEM = "var(--ink)";

type Mode = "calendar" | "relative";

interface Series {
  label: string;
  color: string;
  points: XpHistoryPoint[];
  dashed?: boolean;
}

/**
 * Deux courbes de niveau superposées. En mode « depuis le début », chaque
 * courbe part de sa première validation : on compare des rythmes, pas des dates.
 */
export function CompareLevelChart({
  mine,
  theirs,
  them,
}: {
  mine: XpHistoryPoint[];
  theirs: XpHistoryPoint[];
  them: string;
}) {
  const [mode, setMode] = useState<Mode>("relative");
  const [hover, setHover] = useState<number | null>(null);

  if (mine.length < 2 && theirs.length < 2) {
    return (
      <p className="font-mono text-xs text-muted">Pas assez de projets validés pour comparer.</p>
    );
  }

  const series: Series[] = [
    { label: "toi", color: ME, points: mine },
    { label: them, color: THEM, points: theirs, dashed: true },
  ];
  // En relatif, le temps de chaque point devient « ms depuis sa première validation ».
  const origin = (s: Series) => (s.points.length ? Date.parse(s.points[0].date) : 0);
  const timeOf = (s: Series, p: XpHistoryPoint) =>
    Date.parse(p.date) - (mode === "relative" ? origin(s) : 0);

  const allTimes = series.flatMap((s) => s.points.map((p) => timeOf(s, p)));
  const minTime = mode === "relative" ? 0 : Math.min(...allTimes);
  const maxTime = Math.max(minTime + DAY_MS, ...allTimes);
  const maxLevel = Math.max(
    1,
    Math.ceil(Math.max(...series.flatMap((s) => s.points.map((p) => p.level)))),
  );
  const step = maxLevel > 10 ? 5 : maxLevel > 4 ? 2 : 1;
  const ticks = Array.from({ length: Math.floor(maxLevel / step) + 1 }, (_, i) => i * step);

  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (t: number) => MARGIN.left + ((t - minTime) / (maxTime - minTime)) * plotWidth;
  const y = (level: number) => MARGIN.top + plotHeight * (1 - level / maxLevel);

  const path = (s: Series) =>
    s.points
      .map((p, i) => {
        const px = x(timeOf(s, p));
        const prevY = i === 0 ? y(0) : y(s.points[i - 1].level);
        return `${i === 0 ? `M${px},${prevY}` : `H${px}`} V${y(p.level)}`;
      })
      .join(" ");

  // Niveau d'une série à l'instant t de l'axe (relatif ou réel).
  const levelOf = (s: Series, t: number) =>
    levelAt(s.points, t + (mode === "relative" ? origin(s) : 0));

  const axisLabel = (t: number) =>
    mode === "relative" ? `${Math.round(t / DAY_MS)} j` : formatDate(new Date(t).toISOString());

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="label flex gap-4" aria-hidden>
          {series.map((s) => (
            <span key={s.label} className="flex items-center gap-2">
              <svg width="20" height="6">
                <line
                  x1="0"
                  x2="20"
                  y1="3"
                  y2="3"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeDasharray={s.dashed ? "4 3" : undefined}
                />
              </svg>
              {s.label}
            </span>
          ))}
        </div>
        <div role="group" aria-label="Axe du temps" className="label flex border border-ink">
          {(
            [
              ["relative", "Depuis le début"],
              ["calendar", "Dates réelles"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className="px-3 py-1.5 aria-pressed:bg-ink aria-pressed:text-paper"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="h-5 font-mono text-xs text-muted" aria-live="polite">
        {hover === null
          ? "Survole la courbe pour comparer à un instant donné"
          : `${axisLabel(hover)} · toi ${formatLevel(levelOf(series[0], hover))} · ${them} ${formatLevel(levelOf(series[1], hover))}`}
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full touch-none"
        role="img"
        aria-label={`Niveau de toi et de ${them} ${mode === "relative" ? "depuis la première validation" : "dans le temps"}`}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const svgX = ((e.clientX - rect.left) / rect.width) * WIDTH;
          const t = minTime + ((svgX - MARGIN.left) / plotWidth) * (maxTime - minTime);
          setHover(Math.min(Math.max(t, minTime), maxTime));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--chart-grid)"
            />
            <text
              x={MARGIN.left - 8}
              y={y(tick)}
              dy="0.32em"
              textAnchor="end"
              fontSize={11}
              fill="var(--chart-text)"
            >
              {tick}
            </text>
          </g>
        ))}
        <text x={MARGIN.left} y={HEIGHT - 6} fontSize={11} fill="var(--chart-text)">
          {axisLabel(minTime)}
        </text>
        <text
          x={WIDTH - MARGIN.right}
          y={HEIGHT - 6}
          textAnchor="end"
          fontSize={11}
          fill="var(--chart-text)"
        >
          {axisLabel(maxTime)}
        </text>
        {series.map((s) =>
          s.points.length === 0 ? null : (
            <g key={s.label}>
              <path
                d={path(s)}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? "5 4" : undefined}
                strokeLinejoin="round"
              />
              {/* Étiquette directe en bout de courbe. */}
              <text
                x={x(timeOf(s, s.points[s.points.length - 1])) + 6}
                y={y(s.points[s.points.length - 1].level)}
                dy="0.32em"
                fontSize={11}
                fill="var(--ink)"
                fontFamily="var(--font-mono)"
              >
                {s.label}
              </text>
            </g>
          ),
        )}
        {hover !== null && (
          <>
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={MARGIN.top}
              y2={MARGIN.top + plotHeight}
              stroke="var(--chart-text)"
            />
            {series.map((s) => (
              <circle
                key={s.label}
                cx={x(hover)}
                cy={y(levelOf(s, hover))}
                r={4}
                fill={s.color}
                stroke="var(--chart-surface)"
                strokeWidth={2}
              />
            ))}
          </>
        )}
      </svg>
    </figure>
  );
}
