"use client";

import { useState } from "react";
import type { HeatmapCell } from "@/domain/stats/logtime";
import { formatDay, formatDuration } from "./format";

const CELL = 11;
const GAP = 2;
const STEP = CELL + GAP;
const LEFT = 28;
const TOP = 16;
const DAY_LABELS: [number, string][] = [
  [0, "lun"],
  [2, "mer"],
  [4, "ven"],
];
const monthFormat = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });

/** Une année de présence en grille : une colonne par semaine, une case par jour. */
export function LogtimeHeatmap({ weeks }: { weeks: HeatmapCell[][] }) {
  const [active, setActive] = useState<HeatmapCell | null>(null);
  const width = LEFT + weeks.length * STEP;
  const height = TOP + 7 * STEP;

  // Étiquette de mois sur la première semaine qui commence dans ce mois.
  const months = weeks.flatMap((week, i) => {
    const month = week[0].day.slice(0, 7);
    const previous = i > 0 ? weeks[i - 1][0].day.slice(0, 7) : null;
    return month !== previous && i < weeks.length - 2
      ? [{ x: LEFT + i * STEP, label: monthFormat.format(new Date(`${week[0].day}T00:00:00Z`)) }]
      : [];
  });

  const monthly = new Map<string, number>();
  for (const cell of weeks.flat()) {
    if (cell.future) continue;
    const key = cell.day.slice(0, 7);
    monthly.set(key, (monthly.get(key) ?? 0) + cell.seconds);
  }

  return (
    <figure className="flex flex-col gap-3">
      <p className="h-5 font-mono text-xs text-muted" aria-live="polite">
        {active
          ? `${formatDay(active.day)} · ${active.seconds > 0 ? formatDuration(active.seconds) : "absent"}`
          : "Survole un jour pour le détail"}
      </p>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          style={{ minWidth: width }}
          role="img"
          aria-label={`Présence au campus par jour sur ${weeks.length} semaines`}
          onMouseLeave={() => setActive(null)}
        >
          {months.map((m) => (
            <text key={m.x} x={m.x} y={10} fontSize={10} fill="var(--chart-text)" fontFamily="var(--font-mono)">
              {m.label}
            </text>
          ))}
          {DAY_LABELS.map(([row, label]) => (
            <text
              key={label}
              x={0}
              y={TOP + row * STEP + CELL - 2}
              fontSize={10}
              fill="var(--chart-text)"
              fontFamily="var(--font-mono)"
            >
              {label}
            </text>
          ))}
          {weeks.map((week, w) =>
            week.map((cell, d) =>
              cell.future ? null : (
                <rect
                  key={cell.day}
                  x={LEFT + w * STEP}
                  y={TOP + d * STEP}
                  width={CELL}
                  height={CELL}
                  fill={`var(--heat-${cell.level})`}
                  stroke={active?.day === cell.day ? "var(--ink)" : "none"}
                  strokeWidth={1.5}
                  tabIndex={-1}
                  aria-label={`${formatDay(cell.day)} : ${formatDuration(cell.seconds)}`}
                  onMouseEnter={() => setActive(cell)}
                />
              ),
            ),
          )}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted">
          <span>0 h</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <span
              key={level}
              className="inline-block h-[11px] w-[11px]"
              style={{ background: `var(--heat-${level})` }}
              aria-hidden
            />
          ))}
          <span>7 h et +</span>
        </div>
        <details className="text-sm">
          <summary className="label cursor-pointer text-muted hover:text-ink">Total par mois</summary>
          <table className="mt-2 font-mono text-xs">
            <tbody>
              {[...monthly].map(([month, seconds]) => (
                <tr key={month} className="border-t border-rule">
                  <td className="py-1 pr-6">
                    {new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
                      new Date(`${month}-01T00:00:00Z`),
                    )}
                  </td>
                  <td className="py-1 text-right tabular-nums">{formatDuration(seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </figure>
  );
}
