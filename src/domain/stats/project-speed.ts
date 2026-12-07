import type { ProjectAttempt } from "../student/student";

const DAY_MS = 86_400_000;

export interface ProjectSpeed {
  projectId: number;
  name: string;
  markedAt: string;
  /** Jours entre l'inscription et la validation. */
  days: number;
  /** Durée moyenne des étudiants sur ce projet, en jours. */
  averageDays: number;
  /** days / averageDays : < 1 = plus rapide que la moyenne. */
  ratio: number;
}

export interface RetriedProject {
  projectId: number;
  name: string;
  retries: number;
}

export interface SpeedReport {
  speeds: ProjectSpeed[];
  /** Projets repassés : non comparés, la moyenne ne compte que la dernière tentative. */
  retried: RetriedProject[];
  /** Ratio médian, null sans projet comparable. */
  medianRatio: number | null;
  fasterCount: number;
}

/**
 * Compare ton temps sur chaque projet validé du premier coup à la durée
 * moyenne des étudiants (données du catalogue, en secondes).
 */
export function projectSpeeds(
  projects: readonly ProjectAttempt[],
  averageSecondsByProjectId: ReadonlyMap<number, number>,
): SpeedReport {
  const speeds: ProjectSpeed[] = [];
  const retried: RetriedProject[] = [];

  for (const p of projects) {
    const average = averageSecondsByProjectId.get(p.projectId);
    if (!p.validated || !average || average <= 0) continue;
    if (p.retries > 0) {
      retried.push({ projectId: p.projectId, name: p.name, retries: p.retries });
      continue;
    }
    if (p.startedAt === null || p.markedAt === null) continue;
    const start = Date.parse(p.startedAt);
    const end = Date.parse(p.markedAt);
    if (Number.isNaN(start) || Number.isNaN(end) || end < start) continue;
    const days = (end - start) / DAY_MS;
    const averageDays = average / 86_400;
    speeds.push({
      projectId: p.projectId,
      name: p.name,
      markedAt: p.markedAt,
      days,
      averageDays,
      ratio: days / averageDays,
    });
  }

  speeds.sort((a, b) => Date.parse(b.markedAt) - Date.parse(a.markedAt));
  retried.sort((a, b) => b.retries - a.retries || a.name.localeCompare(b.name));

  return {
    speeds,
    retried,
    medianRatio: median(speeds.map((s) => s.ratio)),
    fasterCount: speeds.filter((s) => s.ratio < 1).length,
  };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
