import type { NextProjects } from "@/domain/curriculum/next-projects";
import { formatLevel, formatXp } from "../_components/format";

export interface ProjectGain {
  levelAfter: number;
  /** Jours de blackhole estimés, null sans blackhole. */
  blackholeDays: number | null;
}

/** Étapes restantes du rang, avec ce que chaque projet rapporte (note 100, sans bonus). */
export function NextProjectsList({
  next,
  gainOf,
}: {
  next: NextProjects;
  gainOf: (experience: number) => ProjectGain;
}) {
  return (
    <div className="flex flex-col">
      <div className="label grid grid-cols-[1fr_5rem_5rem_6rem] gap-4 border-b border-ink pb-2 text-muted">
        <span>Projet</span>
        <span className="text-right">XP</span>
        <span className="text-right">Niveau</span>
        <span className="text-right">Blackhole*</span>
      </div>
      <ul>
        {next.remaining.map((step) => (
          <li
            key={step.options.map((o) => o.projectId).join("-")}
            className="border-b border-rule py-1"
          >
            {step.options.length > 1 && <p className="label pt-2 text-muted">Au choix</p>}
            <ul>
              {step.options.map((o) => {
                const gain = o.experience > 0 ? gainOf(o.experience) : null;
                return (
                  <li
                    key={o.projectId}
                    className="grid grid-cols-[1fr_5rem_5rem_6rem] items-baseline gap-4 py-2"
                  >
                    <span className="font-display text-2xl md:text-3xl">
                      {o.name}
                      {o.inProgress && (
                        <span className="label ml-3 align-middle text-grain grain-tight">
                          en cours
                        </span>
                      )}
                    </span>
                    <span className="text-right font-mono text-sm tabular-nums">
                      {o.experience > 0 ? formatXp(o.experience) : "—"}
                    </span>
                    <span className="text-right font-mono text-sm tabular-nums">
                      {gain ? formatLevel(gain.levelAfter) : "—"}
                    </span>
                    <span className="text-right font-mono text-sm tabular-nums">
                      {gain?.blackholeDays == null ? "—" : `+${Math.round(gain.blackholeDays)} j`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
