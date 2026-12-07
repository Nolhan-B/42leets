"use client";

import { useMemo, useState } from "react";
import { LevelTable, type LevelThreshold } from "@/domain/xp/level-table";
import { simulateProgression } from "@/domain/xp/simulation";
import type { CatalogProject } from "@/infra/catalog/static-catalog";
import { entryKey, type StoredPlanEntry } from "@/infra/plan-storage";
import { CustomProjectForm } from "./custom-project-form";
import { formatLevel, formatXp } from "../_components/format";
import { PlanRow } from "./plan-row";
import { resolvePlan } from "./resolve-plan";
import { useStoredPlan } from "./use-stored-plan";

interface CalculatorProps {
  thresholds: LevelThreshold[];
  projects: CatalogProject[];
  /** Étudiant connecté : niveau à reprendre et projets déjà validés. */
  student: { level: number; validatedProjectIds: number[] } | null;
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

  const startLevel = clamp(plan.startLevel ?? student?.level ?? 0, 0, table.maxLevel);
  const usesOwnLevel = plan.startLevel === null && student !== null;

  const rows = resolvePlan(plan, projectsById);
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
    <div className="flex flex-col gap-12">
      <dl className="grid gap-px border border-rule bg-rule sm:grid-cols-3">
        <div className="flex flex-col gap-2 bg-paper p-4 md:p-5">
          <dt>
            <label htmlFor="start-level" className="label text-muted">
              Niveau actuel
            </label>
          </dt>
          <dd>
            <input
              id="start-level"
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
              className="field w-full font-display text-5xl tabular-nums"
            />
          </dd>
          {usesOwnLevel && (
            <dd className="font-mono text-[11px] text-muted">ton niveau actuel</dd>
          )}
          {student && plan.startLevel !== null && (
            <dd>
              <button
                type="button"
                onClick={() =>
                  setPlan({ ...plan, startLevel: null })
                }
                className="label underline underline-offset-4 hover:text-muted"
              >
                Reprendre mon niveau ({formatLevel(student.level)})
              </button>
            </dd>
          )}
        </div>
        <Stat label="XP gagnée" value={`+${formatXp(result.totalExperienceGained)}`} />
        <Stat label="Niveau final" value={formatLevel(result.finalLevel)} accent />
      </dl>

      <section className="flex flex-col gap-3">
        <label htmlFor="project-search" className="label">
          (01) Ajouter un projet
        </label>
        <input
          id="project-search"
          type="search"
          placeholder="ft_transcendence, minishell…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="field py-2 font-display text-3xl placeholder:text-muted/50 md:text-4xl"
        />
        {searchResults.length > 0 && (
          <ul className="border-b border-ink">
            {searchResults.map((p) => (
              <li key={p.id} className="border-t border-rule">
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
                  className="group relative flex w-full items-baseline justify-between gap-4 overflow-hidden px-2 py-2.5 text-left"
                >
                  <span className="absolute inset-0 origin-bottom scale-y-0 grain-bg transition-transform duration-300 ease-expo group-hover:scale-y-100" />
                  <span className="relative font-mono text-sm group-hover:text-on-grain">
                    + {p.name}
                    {validatedIds.has(p.id) && (
                      <span className="label ml-3 text-muted group-hover:text-on-grain">déjà validé</span>
                    )}
                  </span>
                  <span className="relative font-mono text-xs tabular-nums text-muted group-hover:text-on-grain">
                    {formatXp(p.difficulty)} XP
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query && searchResults.length === 0 && (
          <p className="font-mono text-xs text-muted">
            Aucun projet trouvé. Ajoute-le à la main juste en dessous.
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

      <section className="flex flex-col gap-3">
        <p className="label">(03) Ton plan</p>
        {rows.length === 0 ? (
          <p className="border-t border-ink pt-4 font-mono text-sm text-muted">
            Ajoute des projets pour voir le niveau que tu atteindras.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="label text-muted">
                  <tr className="border-b border-ink">
                    <th className="py-2 pr-4 font-normal">Projet</th>
                    <th className="py-2 pr-4 font-normal">XP</th>
                    <th className="py-2 pr-4 font-normal">Note</th>
                    <th className="py-2 pr-4 font-normal">Coalition</th>
                    <th className="py-2 pr-4 font-normal">Gagné</th>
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
            </div>
            <button
              type="button"
              onClick={() => setEntries([])}
              className="label w-fit text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              Vider le plan
            </button>
          </>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-2 bg-paper p-4 md:p-5">
      <dt className="label text-muted">{label}</dt>
      <dd className={`font-display text-5xl tabular-nums ${accent ? "text-grain grain-tight" : ""}`}>{value}</dd>
    </div>
  );
}
