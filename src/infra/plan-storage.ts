import { MAX_GRADE, MIN_GRADE } from "@/domain/xp/project-experience";

export interface StoredPlanEntry {
  projectId: number;
  grade: number;
  coalitionBonus: boolean;
}

export interface StoredPlan {
  startLevel: number;
  entries: StoredPlanEntry[];
}

export const PLAN_STORAGE_KEY = "42leets:calculator-plan:v1";

export const EMPTY_PLAN: StoredPlan = { startLevel: 0, entries: [] };

/**
 * Relit un plan sauvegardé. Le localStorage peut contenir n'importe quoi
 * (ancienne version, édition à la main) : toute entrée invalide est ignorée,
 * et un contenu illisible donne un plan vide.
 */
export function parseStoredPlan(raw: string | null): StoredPlan {
  if (raw === null) {
    return EMPTY_PLAN;
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_PLAN;
  }
  if (typeof data !== "object" || data === null) {
    return EMPTY_PLAN;
  }
  const { startLevel, entries } = data as Record<string, unknown>;
  return {
    startLevel: isValidLevel(startLevel) ? startLevel : 0,
    entries: Array.isArray(entries) ? entries.filter(isValidEntry) : [],
  };
}

export function serializePlan(plan: StoredPlan): string {
  return JSON.stringify(plan);
}

function isValidLevel(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isValidEntry(value: unknown): value is StoredPlanEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { projectId, grade, coalitionBonus } = value as Record<string, unknown>;
  return (
    Number.isInteger(projectId) &&
    typeof grade === "number" &&
    grade >= MIN_GRADE &&
    grade <= MAX_GRADE &&
    typeof coalitionBonus === "boolean"
  );
}
