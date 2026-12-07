import { projectRank, type ProjectRank } from "@/domain/rank/rank";
import type { Student } from "@/domain/student/student";
import type { Cache, FortyTwoGateway } from "./ports";

export interface ProjectRanks {
  projectId: number;
  campus: ProjectRank | null;
  world: ProjectRank;
}

export class ProjectNotValidatedError extends Error {
  constructor(readonly projectId: number) {
    super(`Projet ${projectId} non validé ou sans date de correction`);
    this.name = "ProjectNotValidatedError";
  }
}

/** Le total de validations bouge : on le relit une fois par jour. */
export const TOTAL_TTL_SECONDS = 24 * 60 * 60;

/**
 * Rang de validation de l'étudiant sur un projet, dans son campus et dans le
 * monde. Le nombre de validations antérieures ne change plus une fois le
 * projet validé : il est calculé une seule fois et gardé sans expiration.
 * La date de validation vient du profil côté serveur, jamais du client.
 */
export async function getProjectRank(
  gateway: FortyTwoGateway,
  cache: Cache,
  student: Pick<Student, "id" | "campus" | "projects">,
  projectId: number,
): Promise<ProjectRanks> {
  const attempt = student.projects.find((p) => p.projectId === projectId);
  if (!attempt?.validated || attempt.markedAt === null) {
    throw new ProjectNotValidatedError(projectId);
  }
  const before = attempt.markedAt;

  const scopes: { name: string; campusId?: number }[] = [{ name: "world" }];
  if (student.campus) {
    scopes.push({ name: `campus:${student.campus.id}`, campusId: student.campus.id });
  }

  const ranks = await Promise.all(
    scopes.map(async ({ name, campusId }) => {
      const validatedBefore = await cached(
        cache,
        `rank:v1:before:${projectId}:${student.id}:${before}:${name}`,
        undefined,
        () => gateway.countValidations(projectId, { campusId, before }),
      );
      const total = await cached(
        cache,
        `rank:v1:total:${projectId}:${name}`,
        TOTAL_TTL_SECONDS,
        () => gateway.countValidations(projectId, { campusId }),
      );
      return projectRank(validatedBefore, total);
    }),
  );

  return { projectId, world: ranks[0], campus: ranks[1] ?? null };
}

async function cached(
  cache: Cache,
  key: string,
  ttlSeconds: number | undefined,
  compute: () => Promise<number>,
): Promise<number> {
  const hit = await cache.get<number>(key);
  if (hit !== null) return hit;
  const value = await compute();
  await cache.set(key, value, ttlSeconds);
  return value;
}
