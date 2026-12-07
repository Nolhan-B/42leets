"use client";

import { useState } from "react";
import type { WeeklyLogtime } from "@/domain/stats/logtime";
import { formatDay, formatDuration } from "./format";

const WIDTH = 640;
const HEIGHT = 200;
const MARGIN = { top: 16, right: 8, bottom: 24, left: 40 };
const MAX_BAR_WIDTH = 24;
const RADIUS = 4;

/** Pas d'axe « propre » en heures : 0, 10, 20… ou 0, 5, 10… selon le max. */
function hourTicks(maxHours: number): number[] {
  const step = [1, 2, 5, 10, 20, 25, 50].find((s) => maxHours / s <= 4) ?? 100;
  const top = Math.max(step, Math.ceil(maxHours / step) * step);
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
}

/** Colonne arrondie en haut, carrée sur la ligne de base. */
function columnPath(x: number, y: number, width: number, height: number): string {
  const r = Math.min(RADIUS, height, width / 2);
  const bottom = y + height;
  return [
    `M${x},${bottom}`,
    `V${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `H${x + width - r}`,
    `Q${x + width},${y} ${x + width},${y + r}`,
    `V${bottom}`,
    "Z",
  ].join(" ");
}

export function WeeklyLogtimeChart({ weeks }: { weeks: WeeklyLogtime[] }) {
  const [active, setActive] = useState<number | null>(null);
  const ticks = hourTicks(Math.max(...weeks.map((w) => w.seconds / 3600), 0));
  const maxHours = ticks[ticks.length - 1];

  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const band = plotWidth / weeks.length;
  const barWidth = Math.min(MAX_BAR_WIDTH, band - 2);
  const y = (hours: number) => MARGIN.top + plotHeight * (1 - hours / maxHours);

  const activeWeek = active === null ? null : weeks[active];

  return (
    <figure className="flex flex-col gap-2">
      <p className="h-5 text-sm text-[var(--chart-text)]" aria-live="polite">
        {activeWeek
          ? `Semaine du ${formatDay(activeWeek.weekStart)} : ${formatDuration(activeWeek.seconds)}`
          : "Survole une semaine pour le détail"}
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Temps de présence par semaine sur ${weeks.length} semaines`}
        onMouseLeave={() => setActive(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--chart-grid)"
              strokeWidth={1}
            />
            <text
              x={MARGIN.left - 8}
              y={y(tick)}
              dy="0.32em"
              textAnchor="end"
              fontSize={11}
              fill="var(--chart-text)"
            >
              {tick} h
            </text>
          </g>
        ))}
        {weeks.map((week, i) => {
          const hours = week.seconds / 3600;
          const x = MARGIN.left + band * i + (band - barWidth) / 2;
          const top = y(hours);
          const isActive = active === i;
          return (
            <g key={week.weekStart}>
              {hours > 0 && (
                <path
                  d={columnPath(x, top, barWidth, MARGIN.top + plotHeight - top)}
                  fill="var(--chart-series)"
                  opacity={active === null || isActive ? 1 : 0.45}
                />
              )}
              {(i % 3 === 0 || i === weeks.length - 1) && (
                <text
                  x={x + barWidth / 2}
                  y={HEIGHT - 6}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--chart-text)"
                >
                  {formatDay(week.weekStart)}
                </text>
              )}
              {/* Zone de survol plus large que la colonne. */}
              <rect
                x={MARGIN.left + band * i}
                y={MARGIN.top}
                width={band}
                height={plotHeight}
                fill="transparent"
                tabIndex={0}
                aria-label={`Semaine du ${formatDay(week.weekStart)} : ${formatDuration(week.seconds)}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
            </g>
          );
        })}
      </svg>
      <details className="text-sm">
        <summary className="cursor-pointer text-[var(--chart-text)]">Voir le tableau</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead className="text-[var(--chart-text)]">
            <tr>
              <th className="py-1 font-normal">Semaine du</th>
              <th className="py-1 text-right font-normal">Présence</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.weekStart} className="border-t border-foreground/10">
                <td className="py-1">{formatDay(week.weekStart)}</td>
                <td className="py-1 text-right tabular-nums">{formatDuration(week.seconds)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
