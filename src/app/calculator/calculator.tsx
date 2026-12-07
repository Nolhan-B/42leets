"use client";

import { useMemo, useState } from "react";
import { LevelTable, type LevelThreshold } from "@/domain/xp/level-table";
import { simulateProgression, type PlannedProject } from "@/domain/xp/simulation";
import type { CatalogProject } from "@/infra/catalog/static-catalog";
import { entryKey, type StoredPlanEntry } from "@/infra/plan-storage";
import { CustomProjectForm } from "./custom-project-form";
import { formatLevel, formatXp } from "../_components/format";
import { PlanRow } from "./plan-row";
import { useStoredPlan } from "./use-stored-plan";

interface CalculatorProps {
  thresholds: LevelThreshold[];
  projects: CatalogProject[];
  /** Étudiant connecté : niveau à reprendre et projets déjà validés. */
  student: { level: number; validatedProjectIds: number[] } | null;
}

interface Row {
  entry: StoredPlanEntry;
  planned: PlannedProject;
}

const MAX_SEARCH_RESULTS = 8;
const DEFAULT_GRADE = 100;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function Calculator({ thresholds, projects, student }: CalculatorProps) {
  const table = useMemo(() => new LevelTable(thresholds), [thresholds]);
  const projectsById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );
  const [plan, setPlan] = useStoredPlan();
  const [search, setSearch] = useState("");

  const startLevel = clamp(plan.startLevel, 0, table.maxLevel);

  // Les projets du catalogue qui n'existent plus sont ignorés.
  const rows: Row[] = plan.entries.flatMap((entry): Row[] => {
    const base = {
      key: entryKey(entry),
      grade: entry.grade,
      coalitionBonus: entry.coalitionBonus,
    };
    if (entry.kind === "custom") {
      return [{ entry, planned: { ...base, name: entry.name, difficulty: entry.experience } }];
    }
    const project = projectsById.get(entry.projectId);
    return project
      ? [{ entry, planned: { ...base, name: project.name, difficulty: project.difficulty } }]
      : [];
  });
  const result = simulateProgression(
    table,
    startLevel,
    rows.map((r) => r.planned),
  );

  const validatedIds = new Set(student?.validatedProjectIds ?? []);
  const plannedIds = new Set(
    plan.entries.flatMap((e) => (e.kind === "catalog" ? [e.projectId] : [])),
  );
  const query = search.trim().toLowerCase();
  const searchResults = query
    ? projects
        .filter((p) => !plannedIds.has(p.id))
        .filter((p) => p.name.toLowerCase().includes(query))
        .slice(0, MAX_SEARCH_RESULTS)
    : [];

  const setEntries = (entries: StoredPlanEntry[]) => setPlan({ ...plan, entries });

  const addEntry = (entry: StoredPlanEntry) => setEntries([...plan.entries, entry]);

  const replaceEntry = (key: string, next: StoredPlanEntry) =>
    setEntries(plan.entries.map((e) => (entryKey(e) === key ? next : e)));

  const removeEntry = (key: string) =>
    setEntries(plan.entries.filter((e) => entryKey(e) !== key));

  // Échange avec la ligne visible voisine (des entrées masquées peuvent
  // s'intercaler dans le plan stocké).
  const moveEntry = (rowIndex: number, offset: -1 | 1) => {
    const target = rows[rowIndex + offset];
    if (!target) return;
    const from = plan.entries.indexOf(rows[rowIndex].entry);
    const to = plan.entries.indexOf(target.entry);
    const entries = [...plan.entries];
    [entries[from], entries[to]] = [entries[to], entries[from]];
    setEntries(entries);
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
          {student && Math.abs(student.level - startLevel) > 0.001 && (
            <button
              type="button"
              onClick={() =>
                setPlan({ ...plan, startLevel: clamp(student.level, 0, table.maxLevel) })
              }
              className="w-fit text-sm text-accent hover:underline"
            >
              Reprendre mon niveau ({formatLevel(student.level)})
            </button>
          )}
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
                  onClick={() => {
                    addEntry({
                      kind: "catalog",
                      projectId: p.id,
                      grade: DEFAULT_GRADE,
                      coalitionBonus: false,
                    });
                    setSearch("");
                  }}
                  className="flex w-full justify-between px-4 py-2 text-left hover:bg-foreground/5"
                >
                  <span>
                    {p.name}
                    {validatedIds.has(p.id) && (
                      <span className="ml-2 text-xs opacity-60">déjà validé</span>
                    )}
                  </span>
                  <span className="opacity-60">{formatXp(p.difficulty)} XP</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query && searchResults.length === 0 && (
          <p className="text-sm opacity-60">
            Aucun projet trouvé. Tu peux l&apos;ajouter à la main ci-dessous.
          </p>
        )}
      </section>

      <CustomProjectForm
        onAdd={(name, experience) =>
          addEntry({
            kind: "custom",
            id: crypto.randomUUID(),
            name,
            experience,
            grade: DEFAULT_GRADE,
            coalitionBonus: false,
          })
        }
      />

      {rows.length === 0 ? (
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
              {rows.map((row, index) => (
                <PlanRow
                  key={row.planned.key}
                  entry={row.entry}
                  step={result.steps[index]}
                  isFirst={index === 0}
                  isLast={index === rows.length - 1}
                  onChange={(next) => replaceEntry(row.planned.key, next)}
                  onMove={(offset) => moveEntry(index, offset)}
                  onRemove={() => removeEntry(row.planned.key)}
                />
              ))}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() => setEntries([])}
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
