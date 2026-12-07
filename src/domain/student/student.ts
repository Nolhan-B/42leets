/** Tentative d'un étudiant sur un projet, telle que l'intra la décrit. */
export interface ProjectAttempt {
  projectId: number;
  name: string;
  parentId: number | null;
  status: string;
  finalMark: number | null;
  validated: boolean;
  /** Date ISO de la dernière correction, null si jamais corrigé. */
  markedAt: string | null;
  /** Date ISO de la première inscription au projet. */
  startedAt: string | null;
  /** Nombre de repasses (0 = validé ou en cours dès la première tentative). */
  retries: number;
}

export interface Campus {
  id: number;
  name: string;
}

export interface Coalition {
  name: string;
  /** Couleur hexadécimale (#rrggbb) fournie par l'intra. */
  color: string | null;
  imageUrl: string | null;
}

export interface Skill {
  name: string;
  level: number;
}

/** Profil d'un étudiant sur le 42cursus. */
export interface Student {
  id: number;
  login: string;
  displayName: string;
  imageUrl: string | null;
  campus: Campus | null;
  level: number;
  /** Date ISO du blackhole, null s'il n'y en a pas (ou plus). */
  blackholedAt: string | null;
  cursusBeganAt: string | null;
  correctionPoints: number;
  wallet: number;
  skills: Skill[];
  projects: ProjectAttempt[];
}

/**
 * Une ligne par projet. Un projet peut apparaître plusieurs fois (repasse,
 * ancien cursus) : on garde la tentative validée, puis la plus récente.
 */
export function bestAttempts(attempts: readonly ProjectAttempt[]): ProjectAttempt[] {
  const best = new Map<number, ProjectAttempt>();
  for (const attempt of attempts) {
    const current = best.get(attempt.projectId);
    if (!current || isBetter(attempt, current)) {
      best.set(attempt.projectId, attempt);
    }
  }
  return [...best.values()];
}

function isBetter(candidate: ProjectAttempt, current: ProjectAttempt): boolean {
  if (candidate.validated !== current.validated) {
    return candidate.validated;
  }
  return timeOf(candidate.markedAt) > timeOf(current.markedAt);
}

function timeOf(date: string | null): number {
  if (date === null) return Number.NEGATIVE_INFINITY;
  const time = Date.parse(date);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

/** Jours restants avant le blackhole (arrondi au jour inférieur), null si aucun. */
export function daysUntilBlackhole(student: Pick<Student, "blackholedAt">, now: Date): number | null {
  if (student.blackholedAt === null) return null;
  const time = Date.parse(student.blackholedAt);
  if (Number.isNaN(time)) return null;
  return Math.floor((time - now.getTime()) / 86_400_000);
}
