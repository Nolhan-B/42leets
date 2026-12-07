import type { EvaluationInput } from "@/domain/stats/evaluations";
import type { DailyLogtime } from "@/domain/stats/logtime";
import type { Coalition, Student } from "@/domain/student/student";
import type { Cache, FortyTwoGateway } from "./ports";

/** Tout ce que les pages affichent sur l'étudiant connecté. */
export interface Profile {
  student: Student;
  coalition: Coalition | null;
  logtime: DailyLogtime;
  rncpEvents: number;
  evaluations: EvaluationInput;
  /** Date ISO de la récupération auprès de l'API. */
  fetchedAt: string;
}

/** Le profil coûte une dizaine de requêtes : on le garde 15 minutes. */
export const PROFILE_TTL_SECONDS = 15 * 60;
export const RECENT_EVALUATIONS_SAMPLE = 100;

export function profileCacheKey(userId: number): string {
  return `profile:v3:${userId}`;
}

export interface LoadProfileOptions {
  /** Ignorer le cache et relire l'API (bouton « Rafraîchir »). */
  refresh?: boolean;
  now: Date;
}

export async function loadProfile(
  gateway: FortyTwoGateway,
  cache: Cache,
  userId: number,
  { refresh = false, now }: LoadProfileOptions,
): Promise<Profile> {
  const key = profileCacheKey(userId);
  if (!refresh) {
    const cached = await cache.get<Profile>(key);
    if (cached) return cached;
  }

  const student = await gateway.getMe();
  if (student.id !== userId) {
    // Le token ne correspond pas à la session : ne jamais mélanger deux comptes.
    throw new Error("Le profil renvoyé par l'API ne correspond pas à la session");
  }

  const [coalition, logtime, rncpEvents, givenTotal, receivedTotal, recentGiven, recentReceived] =
    await Promise.all([
      gateway.getCoalition(userId),
      gateway.getDailyLogtime(userId, student.cursusBeganAt),
      gateway.countRncpEvents(userId),
      gateway.countEvaluationsGiven(userId),
      gateway.countEvaluationsReceived(userId),
      gateway.getRecentEvaluationsGiven(userId, RECENT_EVALUATIONS_SAMPLE),
      gateway.getRecentEvaluationsReceived(userId, RECENT_EVALUATIONS_SAMPLE),
    ]);

  const profile: Profile = {
    student,
    coalition,
    logtime,
    rncpEvents,
    evaluations: { givenTotal, receivedTotal, recentGiven, recentReceived },
    fetchedAt: now.toISOString(),
  };
  await cache.set(key, profile, PROFILE_TTL_SECONDS);
  return profile;
}
