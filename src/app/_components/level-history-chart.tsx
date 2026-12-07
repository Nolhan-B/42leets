"use client";

import { useState } from "react";
import type { XpHistoryPoint } from "@/domain/stats/xp-history";
import { formatDate, formatLevel } from "./format";

const WIDTH = 640;
const HEIGHT = 220;
const MARGIN = { top: 16, right: 16, bottom: 24, left: 32 };

/** Courbe du niveau reconstitué, avec repère vertical et infobulle au survol. */
export function LevelHistoryChart({ points }: { points: XpHistoryPoint[] }) {
  const [active, setActive] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <p className="text-sm text-[var(--chart-text)]">
        Pas assez de projets validés pour tracer une courbe.
      </p>
    );
  }

  const times = points.map((p) => Date.parse(p.date));
  const minTime = times[0];
  const maxTime = times[times.length - 1];
  const maxLevel = Math.max(1, Math.ceil(points[points.length - 1].level));
  const levelStep = maxLevel > 10 ? 5 : maxLevel > 4 ? 2 : 1;
  const ticks = Array.from(
    { length: Math.floor(maxLevel / levelStep) + 1 },
    (_, i) => i * levelStep,
  );

  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (time: number) =>
    MARGIN.left + (maxTime === minTime ? plotWidth : ((time - minTime) / (maxTime - minTime)) * plotWidth);
  const y = (level: number) => MARGIN.top + plotHeight * (1 - level / maxLevel);

  // Escalier : le niveau ne bouge qu'à la validation d'un projet.
  const line = points
    .map((p, i) => {
      const px = x(times[i]);
      const prevY = i === 0 ? y(0) : y(points[i - 1].level);
      return `${i === 0 ? `M${px},${prevY}` : `H${px}`} V${y(p.level)}`;
    })
    .join(" ");
  const area = `${line} V${y(0)} H${x(times[0])} Z`;

  const nearest = (clientX: number, svg: SVGSVGElement) => {
    const rect = svg.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * WIDTH;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(times[i]) - svgX) < Math.abs(x(times[best]) - svgX)) best = i;
    }
    return best;
  };

  const activePoint = active === null ? null : points[active];
  const last = points.length - 1;

  return (
    <figure className="flex flex-col gap-2">
      <p className="h-5 text-sm text-[var(--chart-text)]" aria-live="polite">
        {activePoint
          ? `${formatDate(activePoint.date)} · ${activePoint.projectName} · niveau ${formatLevel(activePoint.level)}`
          : "Survole la courbe pour le détail"}
      </p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full touch-none"
        role="img"
        aria-label={`Niveau reconstitué de ${formatDate(points[0].date)} à ${formatDate(points[last].date)}`}
        onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget))}
        onPointerLeave={() => setActive(null)}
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
            <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--chart-text)">
              {tick}
            </text>
          </g>
        ))}
        <text x={MARGIN.left} y={HEIGHT - 6} fontSize={11} fill="var(--chart-text)">
          {formatDate(points[0].date)}
        </text>
        <text x={WIDTH - MARGIN.right} y={HEIGHT - 6} textAnchor="end" fontSize={11} fill="var(--chart-text)">
          {formatDate(points[last].date)}
        </text>
        <path d={area} fill="var(--chart-wash)" />
        <path d={line} fill="none" stroke="var(--chart-series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {activePoint && active !== null && (
          <>
            <line
              x1={x(times[active])}
              x2={x(times[active])}
              y1={MARGIN.top}
              y2={MARGIN.top + plotHeight}
              stroke="var(--chart-text)"
              strokeWidth={1}
            />
            <circle cx={x(times[active])} cy={y(activePoint.level)} r={4} fill="var(--chart-series)" stroke="var(--chart-surface)" strokeWidth={2} />
          </>
        )}
        <circle cx={x(times[last])} cy={y(points[last].level)} r={4} fill="var(--chart-series)" stroke="var(--chart-surface)" strokeWidth={2} />
      </svg>
      <details className="text-sm">
        <summary className="cursor-pointer text-[var(--chart-text)]">Voir le tableau</summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-[var(--chart-text)]">
            <tr>
              <th className="py-1 font-normal">Date</th>
              <th className="py-1 font-normal">Projet</th>
              <th className="py-1 text-right font-normal">Niveau</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={`${p.date}-${p.projectName}`} className="border-t border-foreground/10">
                <td className="py-1">{formatDate(p.date)}</td>
                <td className="py-1">{p.projectName}</td>
                <td className="py-1 text-right tabular-nums">{formatLevel(p.level)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
