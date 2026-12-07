import type { ProjectAttempt } from "../student/student";
import type { LevelTable } from "../xp/level-table";
import { MAX_GRADE, projectExperience } from "../xp/project-experience";

export interface XpHistoryPoint {
  date: string;
  projectName: string;
  experienceGained: number;
  totalExperience: number;
  level: number;
}

/**
 * Reconstitue la progression d'XP à partir des projets validés et de leur
 * date de correction. C'est une approximation : l'intra ne donne pas
 * l'historique, le bonus coalition n'est pas connu et une repasse décale la date.
 */
export function rebuildXpHistory(
  projects: readonly ProjectAttempt[],
  experienceByProjectId: ReadonlyMap<number, number>,
  table: LevelTable,
): XpHistoryPoint[] {
  const gains = projects
    .flatMap((p) => {
      const difficulty = experienceByProjectId.get(p.projectId);
      if (
        !p.validated ||
        p.markedAt === null ||
        Number.isNaN(Date.parse(p.markedAt)) ||
        p.finalMark === null ||
        !difficulty
      ) {
        return [];
      }
      const grade = Math.min(Math.max(p.finalMark, 0), MAX_GRADE);
      return [
        {
          date: p.markedAt,
          projectName: p.name,
          experienceGained: projectExperience(difficulty, grade, false),
        },
      ];
    })
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  let totalExperience = 0;
  return gains.map((gain) => {
    totalExperience += gain.experienceGained;
    return {
      ...gain,
      totalExperience,
      level: table.levelFromExperience(totalExperience),
    };
  });
}

/**
 * Niveau atteint à un instant donné (en ms) : celui du dernier projet validé
 * avant ou à cet instant, 0 avant le premier. `points` doit être trié par date.
 */
export function levelAt(points: readonly XpHistoryPoint[], time: number): number {
  let level = 0;
  for (const point of points) {
    if (Date.parse(point.date) > time) break;
    level = point.level;
  }
  return level;
}
