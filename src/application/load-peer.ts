import type { DailyLogtime } from "@/domain/stats/logtime";
import type { Coalition, Student } from "@/domain/student/student";
import type { Cache, FortyTwoGateway } from "./ports";

/**
 * Champs d'un autre étudiant gardés pour la comparaison. Le cache est partagé
 * entre utilisateurs : on n'y met que ce qui est affiché, pas le profil brut
 * (wallet, points de correction…).
 */
export type PeerStudent = Pick<
  Student,
  "id" | "login" | "displayName" | "imageUrl" | "campus" | "level" | "projects"
>;

/** Stats publiques d'un autre étudiant, pour la comparaison. */
export interface PeerProfile {
  student: PeerStudent;
  coalition: Coalition | null;
  /** null si l'API n'a pas donné ces données (refus ou panne). */
  logtime: DailyLogtime | null;
  evaluationsGiven: number | null;
  fetchedAt: string;
}

export type PeerResult = { status: "found"; peer: PeerProfile } | { status: "not_found" };

export const PEER_TTL_SECONDS = 60 * 60;
/** Un login inconnu est retenu moins longtemps : il peut être créé entre-temps. */
export const PEER_NOT_FOUND_TTL_SECONDS = 10 * 60;
/** Un profil incomplet (panne passagère possible) est relu bientôt. */
export const PEER_PARTIAL_TTL_SECONDS = 2 * 60;

const LOGIN_PATTERN = /^[a-z0-9-]{1,20}$/;

/** Login saisi → login normalisé, ou null s'il ne peut pas exister sur l'intra. */
export function normalizeLogin(input: string): string | null {
  const login = input.trim().toLowerCase();
  return LOGIN_PATTERN.test(login) ? login : null;
}

export function peerCacheKey(login: string): string {
  return `peer:v1:${login}`;
}

/**
 * Charge un autre étudiant par son login. Le login doit être normalisé
 * (voir `normalizeLogin`). Les données secondaires qui échouent valent null
 * plutôt que de faire échouer toute la comparaison.
 */
export async function loadPeer(
  gateway: FortyTwoGateway,
  cache: Cache,
  login: string,
  { now }: { now: Date },
): Promise<PeerResult> {
  if (normalizeLogin(login) !== login) throw new RangeError(`Login invalide : ${login}`);
  const key = peerCacheKey(login);
  const cached = await cache.get<PeerResult>(key);
  if (cached) return cached;

  const student = await gateway.getUser(login);
  if (!student) {
    const result: PeerResult = { status: "not_found" };
    await cache.set(key, result, PEER_NOT_FOUND_TTL_SECONDS);
    return result;
  }

  const optional = <T>(promise: Promise<T>) => promise.catch(() => null);
  const [coalition, logtime, evaluationsGiven] = await Promise.all([
    optional(gateway.getCoalition(student.id)),
    optional(gateway.getDailyLogtime(student.id, student.cursusBeganAt)),
    optional(gateway.countEvaluationsGiven(student.id)),
  ]);

  const result: PeerResult = {
    status: "found",
    peer: {
      student: {
        id: student.id,
        login: student.login,
        displayName: student.displayName,
        imageUrl: student.imageUrl,
        campus: student.campus,
        level: student.level,
        projects: student.projects,
      },
      coalition,
      logtime,
      evaluationsGiven,
      fetchedAt: now.toISOString(),
    },
  };
  const partial = coalition === null || logtime === null || evaluationsGiven === null;
  await cache.set(key, result, partial ? PEER_PARTIAL_TTL_SECONDS : PEER_TTL_SECONDS);
  return result;
}
