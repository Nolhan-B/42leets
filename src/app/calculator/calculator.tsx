"use client";

import { useMemo, useState } from "react";
import { LevelTable, type LevelThreshold } from "@/domain/xp/level-table";
import { MAX_GRADE, MIN_GRADE } from "@/domain/xp/project-experience";
import { simulateProgression, type PlannedProject } from "@/domain/xp/simulation";
import type { CatalogProject } from "@/infra/catalog/static-catalog";
import type { StoredPlanEntry } from "@/infra/plan-storage";
import { formatLevel, formatXp } from "./format";
import { useStoredPlan } from "./use-stored-plan";

interface CalculatorProps {
  thresholds: LevelThreshold[];
  projects: CatalogProject[];
}

const MAX_SEARCH_RESULTS = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function Calculator({ thresholds, projects }: CalculatorProps) {
  const table = useMemo(() => new LevelTable(thresholds), [thresholds]);
  const projectsById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );
  const [plan, setPlan] = useStoredPlan();
  const [search, setSearch] = useState("");

  const startLevel = clamp(plan.startLevel, 0, table.maxLevel);

  // Les entrées dont le projet n'existe plus dans le catalogue sont ignorées.
  const planned: PlannedProject[] = plan.entries.flatMap((entry) => {
    const project = projectsById.get(entry.projectId);
    return project
      ? [{ ...entry, name: project.name, difficulty: project.difficulty }]
      : [];
  });
  const result = simulateProgression(table, startLevel, planned);

  const plannedIds = new Set(plan.entries.map((e) => e.projectId));
  const query = search.trim().toLowerCase();
  const searchResults = query
    ? projects
        .filter((p) => !plannedIds.has(p.id))
        .filter((p) => p.name.toLowerCase().includes(query))
        .slice(0, MAX_SEARCH_RESULTS)
    : [];

  const updateEntries = (entries: StoredPlanEntry[]) =>
    setPlan({ ...plan, entries });

  const updateEntry = (projectId: number, patch: Partial<StoredPlanEntry>) =>
    updateEntries(
      plan.entries.map((e) => (e.projectId === projectId ? { ...e, ...patch } : e)),
    );

  const addProject = (projectId: number) => {
    updateEntries([
      ...plan.entries,
      { projectId, grade: 100, coalitionBonus: false },
    ]);
    setSearch("");
  };

  const moveEntry = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    if (target < 0 || target >= plan.entries.length) return;
    const entries = [...plan.entries];
    [entries[index], entries[target]] = [entries[target], entries[index]];
    updateEntries(entries);
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-2 rounded-lg border border-foreground/15 p-4">
          <span className="text-sm opacity-70">Niveau actuel</span>
          <input
            type="number"
            min={0}
            max={table.maxLevel}
            step={0.01}
            value={startLevel}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isFinite(value)) {
                setPlan({ ...plan, startLevel: clamp(value, 0, table.maxLevel) });
              }
            }}
            className="bg-transparent text-2xl font-semibold outline-none"
          />
        </label>
        <Stat label="XP gagnée" value={`+${formatXp(result.totalExperienceGained)}`} />
        <Stat label="Niveau final" value={formatLevel(result.finalLevel)} />
      </section>

      <section className="flex flex-col gap-2">
        <label htmlFor="project-search" className="text-sm opacity-70">
          Ajouter un projet
        </label>
        <input
          id="project-search"
          type="search"
          placeholder="ft_transcendence, minishell…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border border-foreground/15 bg-transparent px-4 py-2 outline-none focus:border-foreground/40"
        />
        {searchResults.length > 0 && (
          <ul className="rounded-lg border border-foreground/15">
            {searchResults.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => addProject(p.id)}
                  className="flex w-full justify-between px-4 py-2 text-left hover:bg-foreground/5"
                >
                  <span>{p.name}</span>
                  <span className="opacity-60">{formatXp(p.difficulty)} XP</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query && searchResults.length === 0 && (
          <p className="text-sm opacity-60">Aucun projet trouvé.</p>
        )}
      </section>

      {result.steps.length === 0 ? (
        <p className="opacity-60">
          Ajoute des projets pour voir le niveau que tu atteindras.
        </p>
      ) : (
        <section className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="opacity-60">
              <tr>
                <th className="py-2 pr-4 font-normal">Projet</th>
                <th className="py-2 pr-4 font-normal">XP du projet</th>
                <th className="py-2 pr-4 font-normal">Note</th>
                <th className="py-2 pr-4 font-normal">Bonus coalition</th>
                <th className="py-2 pr-4 font-normal">XP gagnée</th>
                <th className="py-2 pr-4 font-normal">Niveau</th>
                <th className="py-2 font-normal">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {result.steps.map((step, index) => {
                const { projectId, name, difficulty, grade, coalitionBonus } =
                  step.project;
                return (
                  <tr key={projectId} className="border-t border-foreground/10">
                    <td className="py-2 pr-4 font-medium">{name}</td>
                    <td className="py-2 pr-4">{formatXp(difficulty)}</td>
                    <td className="py-2 pr-4">
                      <input
                        type="number"
                        aria-label={`Note pour ${name}`}
                        min={MIN_GRADE}
                        max={MAX_GRADE}
                        value={grade}
                        onChange={(e) => {
                          const value = Number(e.target.value);
                          if (Number.isFinite(value)) {
                            updateEntry(projectId, {
                              grade: clamp(Math.round(value), MIN_GRADE, MAX_GRADE),
                            });
                          }
                        }}
                        className="w-20 rounded border border-foreground/15 bg-transparent px-2 py-1"
                      />
                    </td>
                    <td className="py-2 pr-4">
                      <input
                        type="checkbox"
                        aria-label={`Bonus coalition pour ${name}`}
                        checked={coalitionBonus}
                        onChange={(e) =>
                          updateEntry(projectId, { coalitionBonus: e.target.checked })
                        }
                      />
                    </td>
                    <td className="py-2 pr-4">+{formatXp(step.experienceGained)}</td>
                    <td className="py-2 pr-4 font-semibold">
                      {formatLevel(step.levelAfter)}
                    </td>
                    <td className="flex gap-1 py-2">
                      <IconButton
                        label={`Monter ${name}`}
                        disabled={index === 0}
                        onClick={() => moveEntry(index, -1)}
                      >
                        ↑
                      </IconButton>
                      <IconButton
                        label={`Descendre ${name}`}
                        disabled={index === result.steps.length - 1}
                        onClick={() => moveEntry(index, 1)}
                      >
                        ↓
                      </IconButton>
                      <IconButton
                        label={`Retirer ${name}`}
                        onClick={() =>
                          updateEntries(
                            plan.entries.filter((e) => e.projectId !== projectId),
                          )
                        }
                      >
                        ✕
                      </IconButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() => updateEntries([])}
            className="mt-4 text-sm opacity-60 hover:opacity-100"
          >
            Vider le plan
          </button>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-foreground/15 p-4">
      <span className="text-sm opacity-70">{label}</span>
      <span className="text-2xl font-semibold">{value}</span>
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded px-2 py-1 hover:bg-foreground/10 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
