import {
  isValidCustomExperience,
  isValidCustomName,
} from "@/domain/xp/custom-project";
import { MAX_GRADE, MIN_GRADE } from "@/domain/xp/project-experience";

interface EntryScore {
  grade: number;
  coalitionBonus: boolean;
}

/** Projet du catalogue 42, référencé par son id. */
export interface CatalogPlanEntry extends EntryScore {
  kind: "catalog";
  projectId: number;
}

/** Projet ajouté à la main, avec son nom et son XP. */
export interface CustomPlanEntry extends EntryScore {
  kind: "custom";
  id: string;
  name: string;
  experience: number;
}

export type StoredPlanEntry = CatalogPlanEntry | CustomPlanEntry;

export interface StoredPlan {
  /** Niveau de départ saisi à la main ; null = le niveau réel de l'étudiant. */
  startLevel: number | null;
  entries: StoredPlanEntry[];
}

export const PLAN_STORAGE_KEY = "42leets:calculator-plan:v1";

export const EMPTY_PLAN: StoredPlan = { startLevel: null, entries: [] };

/** Clé unique d'une ligne du plan, stable entre deux rendus. */
export function entryKey(entry: StoredPlanEntry): string {
  return entry.kind === "catalog"
    ? `catalog:${entry.projectId}`
    : `custom:${entry.id}`;
}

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
  if (!isRecord(data)) {
    return EMPTY_PLAN;
  }
  const { startLevel, entries } = data;
  return {
    // Les anciennes versions enregistraient 0 par défaut : on le lit comme
    // « pas de niveau choisi », pour repartir du niveau réel.
    startLevel: isValidLevel(startLevel) && startLevel > 0 ? startLevel : null,
    entries: Array.isArray(entries)
      ? entries.flatMap((e) => {
          const entry = parseEntry(e);
          return entry ? [entry] : [];
        })
      : [],
  };
}

export function serializePlan(plan: StoredPlan): string {
  return JSON.stringify(plan);
}

function parseEntry(value: unknown): StoredPlanEntry | null {
  if (!isRecord(value)) {
    return null;
  }
  const { kind, grade, coalitionBonus } = value;
  if (!isValidGrade(grade) || typeof coalitionBonus !== "boolean") {
    return null;
  }
  // Les plans de la première version n'avaient pas de `kind` :
  // ils ne contenaient que des projets du catalogue.
  if (kind === "catalog" || kind === undefined) {
    const { projectId } = value;
    return Number.isInteger(projectId)
      ? { kind: "catalog", projectId: projectId as number, grade, coalitionBonus }
      : null;
  }
  if (kind === "custom") {
    const { id, name, experience } = value;
    if (
      typeof id !== "string" ||
      id.length === 0 ||
      typeof name !== "string" ||
      !isValidCustomName(name) ||
      typeof experience !== "number" ||
      !isValidCustomExperience(experience)
    ) {
      return null;
    }
    return { kind: "custom", id, name: name.trim(), experience, grade, coalitionBonus };
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidLevel(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isValidGrade(value: unknown): value is number {
  return typeof value === "number" && value >= MIN_GRADE && value <= MAX_GRADE;
}
