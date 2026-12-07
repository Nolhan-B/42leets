import type { LevelTable } from "./level-table";
import { projectExperience } from "./project-experience";

export interface PlannedProject {
  /** Identifie la ligne du plan : projet du catalogue ou projet perso. */
  key: string;
  name: string;
  difficulty: number;
  grade: number;
  coalitionBonus: boolean;
}

export interface SimulationStep {
  project: PlannedProject;
  experienceGained: number;
  levelAfter: number;
}

export interface SimulationResult {
  startLevel: number;
  steps: SimulationStep[];
  totalExperienceGained: number;
  finalLevel: number;
}

/**
 * Applique les projets prévus dans l'ordre, à partir du niveau actuel,
 * et donne le niveau atteint après chacun.
 */
export function simulateProgression(
  table: LevelTable,
  startLevel: number,
  planned: readonly PlannedProject[],
): SimulationResult {
  let experience = table.experienceFromLevel(startLevel);
  let totalExperienceGained = 0;

  const steps = planned.map((project) => {
    const experienceGained = projectExperience(
      project.difficulty,
      project.grade,
      project.coalitionBonus,
    );
    experience += experienceGained;
    totalExperienceGained += experienceGained;
    return {
      project,
      experienceGained,
      levelAfter: table.levelFromExperience(experience),
    };
  });

  return {
    startLevel,
    steps,
    totalExperienceGained,
    finalLevel: table.levelFromExperience(experience),
  };
}
