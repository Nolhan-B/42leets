import type { PlannedProject } from "@/domain/xp/simulation";
import type { CatalogProject } from "@/infra/catalog/static-catalog";
import { entryKey, type StoredPlan, type StoredPlanEntry } from "@/infra/plan-storage";

export interface ResolvedEntry {
  entry: StoredPlanEntry;
  planned: PlannedProject;
}

/**
 * Associe chaque entrée du plan à son nom et à son XP. Les projets du
 * catalogue qui n'existent plus sont ignorés.
 */
export function resolvePlan(
  plan: StoredPlan,
  projectsById: ReadonlyMap<number, CatalogProject>,
): ResolvedEntry[] {
  return plan.entries.flatMap((entry): ResolvedEntry[] => {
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
}
