import type { ProjectAttempt } from "../student/student";

/** Un projet validé par les deux étudiants. */
export interface SharedProject {
  projectId: number;
  name: string;
  /** Dates ISO de validation (null si l'intra n'en donne pas). */
  mineAt: string | null;
  theirsAt: string | null;
  /** Qui l'a validé en premier ; "tie" le même jour, null sans les deux dates. */
  firstBy: "me" | "them" | "tie" | null;
}

export interface ProjectComparison {
  shared: SharedProject[];
  /** Validés par un seul des deux, triés par nom. */
  onlyMine: string[];
  onlyTheirs: string[];
}

function validatedById(projects: readonly ProjectAttempt[]): Map<number, ProjectAttempt> {
  const map = new Map<number, ProjectAttempt>();
  for (const p of projects) if (p.validated) map.set(p.projectId, p);
  return map;
}

function firstBy(mine: string | null, theirs: string | null): SharedProject["firstBy"] {
  if (!mine || !theirs) return null;
  const a = mine.slice(0, 10);
  const b = theirs.slice(0, 10);
  if (a === b) return "tie";
  return a < b ? "me" : "them";
}

const byName = (a: string, b: string) => a.localeCompare(b, "fr");

/** Projets validés en commun et propres à chacun. */
export function compareProjects(
  mine: readonly ProjectAttempt[],
  theirs: readonly ProjectAttempt[],
): ProjectComparison {
  const a = validatedById(mine);
  const b = validatedById(theirs);
  const shared: SharedProject[] = [];
  const onlyMine: string[] = [];
  for (const [id, p] of a) {
    const other = b.get(id);
    if (!other) {
      onlyMine.push(p.name);
      continue;
    }
    shared.push({
      projectId: id,
      name: p.name,
      mineAt: p.markedAt,
      theirsAt: other.markedAt,
      firstBy: firstBy(p.markedAt, other.markedAt),
    });
  }
  const onlyTheirs = [...b].filter(([id]) => !a.has(id)).map(([, p]) => p.name);
  shared.sort((x, y) => byName(x.name, y.name));
  return { shared, onlyMine: onlyMine.sort(byName), onlyTheirs: onlyTheirs.sort(byName) };
}
