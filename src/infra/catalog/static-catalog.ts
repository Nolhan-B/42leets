import "server-only";

// Données reprises de 42calculator (https://github.com/lucas-ht/42calculator),
// sous licence GPL-3.0. Cursus 21 = 42cursus.
import experienceData from "../../../data/experience_21.json";
import projectsData from "../../../data/projects_21.json";
import type { LevelThreshold } from "@/domain/xp/level-table";

export interface CatalogProject {
  id: number;
  name: string;
  difficulty: number;
}

export function getLevelThresholds(): LevelThreshold[] {
  return experienceData.levels.map(({ level, experience }) => ({
    level,
    experience,
  }));
}

/**
 * Projets qui rapportent de l'XP. Les examens et les projets parents
 * (piscines) valent 0 et sont exclus.
 */
export function getXpProjects(): CatalogProject[] {
  return projectsData.projects
    .filter((p) => p.difficulty > 0)
    .map(({ id, name, difficulty }) => ({ id, name, difficulty }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Nom de chaque projet du catalogue, piscines et modules compris. */
export function getProjectNames(): Record<number, string> {
  return Object.fromEntries(projectsData.projects.map((p) => [p.id, p.name]));
}

/** Durée moyenne (secondes) de la dernière tentative, hors examens. */
export function getAverageDurations(): Record<number, number> {
  return Object.fromEntries(
    projectsData.projects
      .filter((p) => !p.exam && p.duration > 0)
      .map((p) => [p.id, p.duration]),
  );
}
