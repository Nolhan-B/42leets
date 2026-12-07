import type { ProjectSpeed } from "@/domain/stats/project-speed";
import { formatDecimal } from "../_components/format";

/** Échelle commune : la plus longue durée (toi ou moyenne) remplit la barre. */
function scaleOf(speeds: ProjectSpeed[]): number {
  return Math.max(1, ...speeds.flatMap((s) => [s.days, s.averageDays]));
}

function days(value: number): string {
  return value < 1 ? "< 1 j" : `${formatDecimal(value)} j`;
}

/**
 * Ton temps (barre pleine) face à la moyenne (repère vertical) sur chaque
 * projet. Une seule série : la moyenne est un repère, pas une couleur.
 */
export function SpeedTable({ speeds }: { speeds: ProjectSpeed[] }) {
  if (speeds.length === 0) {
    return (
      <p className="font-mono text-xs text-muted">
        Aucun projet comparable pour l&apos;instant.
      </p>
    );
  }
  const scale = scaleOf(speeds);
  return (
    <div className="flex flex-col">
      <div className="label grid grid-cols-[minmax(7rem,12rem)_1fr_6rem] gap-4 border-b border-ink pb-2 text-muted">
        <span>Projet</span>
        <span>
          Ton temps <span aria-hidden>▬</span> · moyenne <span aria-hidden>|</span>
        </span>
        <span className="text-right">Écart</span>
      </div>
      <ul>
        {speeds.map((s) => {
          const faster = s.ratio < 1;
          return (
            <li
              key={s.projectId}
              className="grid grid-cols-[minmax(7rem,12rem)_1fr_6rem] items-center gap-4 border-b border-rule py-2"
            >
              <span className="truncate font-mono text-sm" title={s.name}>
                {s.name}
              </span>
              <span
                className="relative h-3"
                role="img"
                aria-label={`${s.name} : ${days(s.days)}, moyenne ${days(s.averageDays)}`}
              >
                <span
                  className="absolute inset-y-0 left-0 bg-[var(--chart-series)]"
                  style={{ width: `${(s.days / scale) * 100}%` }}
                />
                <span
                  className="absolute -inset-y-1 w-0.5 bg-ink"
                  style={{ left: `${(s.averageDays / scale) * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-xs tabular-nums">
                {days(s.days)}
                <span className="block text-muted">
                  {faster ? "↓" : "↑"} ×{formatDecimal(s.ratio)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
