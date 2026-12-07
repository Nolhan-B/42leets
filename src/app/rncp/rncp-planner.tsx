"use client";

import { useMemo, useState } from "react";
import {
  type Achievement,
  type OptionProgress,
  type PlannedScore,
  type Requirement,
  type RncpRules,
  type RncpTitle,
  titleProgress,
} from "@/domain/rncp/rncp";
import { LevelTable, type LevelThreshold } from "@/domain/xp/level-table";
import { simulateProgression } from "@/domain/xp/simulation";
import type { CatalogProject } from "@/infra/catalog/static-catalog";
import type { StoredPlanEntry } from "@/infra/plan-storage";
import { formatLevel, formatXp } from "../_components/format";
import { Stat, StatGrid } from "../_components/ui";
import { resolvePlan } from "../calculator/resolve-plan";
import { useStoredPlan } from "../calculator/use-stored-plan";

interface RncpPlannerProps {
  titles: RncpTitle[];
  rules: RncpRules;
  thresholds: LevelThreshold[];
  projects: CatalogProject[];
  projectNames: Record<number, string>;
  student: {
    level: number;
    events: number;
    achievements: [number, Achievement][];
  };
}

export function RncpPlanner({
  titles,
  rules,
  thresholds,
  projects,
  projectNames,
  student,
}: RncpPlannerProps) {
  const [plan, setPlan] = useStoredPlan();
  const [selectedId, setSelectedId] = useState(titles[0]?.id);

  const table = useMemo(() => new LevelTable(thresholds), [thresholds]);
  const projectsById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const achievements = useMemo(() => new Map(student.achievements), [student.achievements]);

  // Le plan du calculateur sert de simulation : son point de départ est le
  // niveau réel, pas celui saisi à la main.
  const resolved = resolvePlan(plan, projectsById);
  const simulation = simulateProgression(
    table,
    Math.min(student.level, table.maxLevel),
    resolved.map((r) => r.planned),
  );
  const projectedLevel = simulation.finalLevel;
  const planned = new Map<number, PlannedScore>(
    plan.entries.flatMap((e) =>
      e.kind === "catalog"
        ? [[e.projectId, { grade: e.grade, coalitionBonus: e.coalitionBonus }]]
        : [],
    ),
  );

  const progresses = titles.map((title) =>
    titleProgress(title, rules, {
      level: student.level,
      projectedLevel,
      events: student.events,
      achievements,
      planned,
      experienceOf: (id) => projectsById.get(id)?.difficulty ?? 0,
    }),
  );
  const selected = progresses.find((p) => p.title.id === selectedId) ?? progresses[0];

  // Un clic sur un projet l'ajoute au plan (note 100, sans bonus) ou l'en retire.
  const togglePlanned = (projectId: number) => {
    const exists = plan.entries.some((e) => e.kind === "catalog" && e.projectId === projectId);
    const entries: StoredPlanEntry[] = exists
      ? plan.entries.filter((e) => !(e.kind === "catalog" && e.projectId === projectId))
      : [...plan.entries, { kind: "catalog", projectId, grade: 100, coalitionBonus: false }];
    setPlan({ ...plan, entries });
  };
  const gained = simulation.totalExperienceGained;

  const statusOf = (p: (typeof progresses)[number]) =>
    p.complete ? "✓ Obtenu" : p.completeWithPlan ? "◐ Avec ton plan" : "○ En cours";

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-3">
        <StatGrid>
          <Stat label="Niveau actuel" value={formatLevel(student.level)} />
          <Stat
            label="XP ajoutée"
            value={`+${formatXp(gained)}`}
            hint={`${resolved.length} projet${resolved.length > 1 ? "s" : ""} prévu${resolved.length > 1 ? "s" : ""}`}
          />
          <Stat label="Niveau simulé" value={formatLevel(projectedLevel)} accent />
          <Stat
            label="Gain"
            value={`+${formatLevel(Math.max(0, projectedLevel - student.level))}`}
          />
        </StatGrid>
        <p className="font-mono text-xs text-muted">
          Clique sur un projet d&apos;une catégorie pour l&apos;ajouter à ta simulation (ou
          l&apos;en retirer). Le plan est partagé avec le calculateur.
          {resolved.length > planned.size &&
            " Les projets perso comptent pour le niveau, pas pour les catégories."}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Titres RNCP"
        className="grid gap-px border border-ink bg-ink sm:grid-cols-2 lg:grid-cols-4"
      >
        {progresses.map((p) => (
          <button
            key={p.title.id}
            role="tab"
            type="button"
            aria-selected={p.title.id === selected.title.id}
            onClick={() => setSelectedId(p.title.id)}
            className="group flex flex-col items-start gap-2 bg-paper p-4 text-left transition-colors hover:grain-bg hover:text-on-grain aria-selected:bg-ink aria-selected:text-paper"
          >
            <span className="label opacity-70">{p.title.kind}</span>
            <span className="font-display text-2xl">{p.title.name}</span>
            <span className="label">{statusOf(p)}</span>
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-8" role="tabpanel">
        <header className="flex flex-col gap-3 border-t border-ink pt-4">
          <p className="label">
            ({selected.title.kind}) {statusOf(selected)}
          </p>
          <h2 className="font-display text-5xl md:text-7xl">{selected.title.name}</h2>
        </header>
        <ul className="grid gap-px border border-rule bg-rule sm:grid-cols-2">
          {selected.requirements.map((r) => (
            <li key={r.label} className="bg-paper p-4 md:p-5">
              <RequirementBar
                requirement={r}
                format={r.label === "Niveau" ? formatLevel : String}
              />
            </li>
          ))}
        </ul>

        <header className="mt-6 flex flex-col gap-2">
          <p className="label">(Catégories) toutes doivent être remplies</p>
        </header>
        <div className="grid gap-px border border-rule bg-rule md:grid-cols-2">
          {selected.options.map((option) => {
            const definition =
              selected.title.options.find((o) => o.name === option.name) ?? selected.title.suite;
            return (
              <OptionCard
                key={option.name}
                option={option}
                projectIds={definition.projectIds}
                projectNames={projectNames}
                achievements={achievements}
                planned={planned}
                experienceOf={(id) => projectsById.get(id)?.difficulty ?? 0}
                onToggle={togglePlanned}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}

function RequirementBar({
  requirement: r,
  format,
}: {
  requirement: Requirement;
  format: (value: number) => string;
}) {
  const ratio = (value: number) =>
    r.required === 0 ? 100 : Math.min(100, (value / r.required) * 100);
  const status = r.met ? "✓" : r.metWithPlan ? "◐" : "○";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between gap-2 font-mono text-xs">
        <span>
          <span aria-hidden>{status} </span>
          {r.label}
        </span>
        <span className="tabular-nums">
          {format(r.current)}
          {r.projected > r.current && <span className="text-muted"> → {format(r.projected)}</span>}
          <span className="text-muted"> / {format(r.required)}</span>
        </span>
      </div>
      {/* Piste claire, part réelle pleine, part prévue en lavis. */}
      <div
        className="relative h-2 overflow-hidden bg-[var(--chart-wash)]"
        role="meter"
        aria-label={r.label}
        aria-valuemin={0}
        aria-valuemax={r.required}
        aria-valuenow={r.current}
      >
        <div
          className="absolute inset-y-0 left-0 bg-[var(--chart-series)] opacity-40"
          style={{ width: `${ratio(r.projected)}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 bg-[var(--chart-series)]"
          style={{ width: `${ratio(r.current)}%` }}
        />
      </div>
    </div>
  );
}

function OptionCard({
  option,
  projectIds,
  projectNames,
  achievements,
  planned,
  experienceOf,
  onToggle,
}: {
  option: OptionProgress;
  projectIds: number[];
  projectNames: Record<number, string>;
  achievements: ReadonlyMap<number, Achievement>;
  planned: ReadonlyMap<number, PlannedScore>;
  experienceOf: (projectId: number) => number;
  onToggle: (projectId: number) => void;
}) {
  const status = option.met ? "✓" : option.metWithPlan ? "◐" : "○";
  return (
    <article className="flex flex-col gap-4 bg-paper p-4 md:p-5">
      <h3 className="font-display text-3xl">
        <span aria-hidden>{status} </span>
        {option.name}
      </h3>
      <RequirementBar requirement={option.projects} format={String} />
      {option.experience && <RequirementBar requirement={option.experience} format={formatXp} />}
      <ul className="flex flex-wrap gap-1.5" aria-label={`Projets éligibles de ${option.name}`}>
        {projectIds.map((id) => {
          const done = achievements.get(id)?.validated ?? false;
          const isPlanned = !done && planned.has(id);
          const xp = experienceOf(id);
          return (
            <li key={id}>
              <button
                type="button"
                disabled={done}
                aria-pressed={isPlanned}
                onClick={() => onToggle(id)}
                title={
                  done
                    ? "Déjà validé"
                    : isPlanned
                      ? "Retirer de la simulation"
                      : "Ajouter à la simulation"
                }
                className={`border px-2 py-1 font-mono text-xs transition-colors ${
                  done
                    ? "cursor-default border-transparent grain-bg text-on-grain"
                    : isPlanned
                      ? "border-ink bg-ink text-paper hover:bg-transparent hover:text-ink"
                      : "border-rule text-muted hover:border-ink hover:text-ink"
                }`}
              >
                {done ? "✓ " : isPlanned ? "− " : "+ "}
                {projectNames[id] ?? `Projet ${id}`}
                {xp > 0 && <span className="ml-1.5 opacity-60">{formatXp(xp)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
