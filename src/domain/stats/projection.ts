import type { LevelTable } from "../xp/level-table";
import type { XpHistoryPoint } from "./xp-history";

export interface Milestone {
  level: number;
  /** Date ISO estimée, null si le rythme est nul. */
  reachedAt: string | null;
  daysAway: number | null;
}

export interface LevelProjection {
  windowDays: number;
  /** XP gagnée sur la fenêtre (projets validés dans la fenêtre). */
  windowExperience: number;
  experiencePerDay: number;
  milestones: Milestone[];
}

export const PROJECTION_WINDOW_DAYS = 90;
/** Paliers marquants : RNCP 6 (17) et RNCP 7 (21) exigent ces niveaux. */
export const LEVEL_MILESTONES = [10, 17, 21];
const DAY_MS = 86_400_000;

/**
 * Projette les prochains niveaux au rythme récent : XP des projets validés sur
 * les `windowDays` derniers jours, prolongée en ligne droite depuis le niveau réel.
 */
export function projectLevel(
  history: readonly XpHistoryPoint[],
  currentLevel: number,
  table: LevelTable,
  now: Date,
  windowDays = PROJECTION_WINDOW_DAYS,
): LevelProjection {
  if (!Number.isInteger(windowDays) || windowDays <= 0) {
    throw new RangeError(`windowDays invalide : ${windowDays}`);
  }
  const start = now.getTime() - windowDays * DAY_MS;
  const windowExperience = history
    .filter((p) => {
      const t = Date.parse(p.date);
      return t > start && t <= now.getTime();
    })
    .reduce((sum, p) => sum + p.experienceGained, 0);
  const experiencePerDay = windowExperience / windowDays;

  const level = Math.min(Math.max(currentLevel, 0), table.maxLevel);
  const currentExperience = table.experienceFromLevel(level);
  const targets = [Math.floor(level) + 1, ...LEVEL_MILESTONES]
    .filter((l, i, all) => l > level && l <= table.maxLevel && all.indexOf(l) === i)
    .sort((a, b) => a - b);

  const milestones = targets.map((target): Milestone => {
    if (experiencePerDay <= 0) return { level: target, reachedAt: null, daysAway: null };
    const days = Math.ceil(
      (table.experienceFromLevel(target) - currentExperience) / experiencePerDay,
    );
    return {
      level: target,
      reachedAt: new Date(now.getTime() + days * DAY_MS).toISOString(),
      daysAway: days,
    };
  });

  return { windowDays, windowExperience, experiencePerDay, milestones };
}
