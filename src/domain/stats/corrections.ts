import type { Evaluation } from "./evaluations";

export interface PeerCount {
  login: string;
  count: number;
}

export interface CorrectionReport {
  /** Moyenne des notes reçues dans l'échantillon, null sans note. */
  averageMarkReceived: number | null;
  outstandingReceived: number;
  receivedSample: number;
  /** Ceux qui t'ont le plus corrigé. */
  topCorrectors: PeerCount[];
  /** Ceux que tu as le plus corrigés. */
  topCorrected: PeerCount[];
  /** Logins présents dans les deux sens (vous vous êtes corrigés mutuellement). */
  mutual: string[];
  /** Durée médiane d'une correction faite, en minutes (début du créneau → fiche remplie). */
  medianDurationMinutes: number | null;
}

export const TOP_PEERS = 5;
const OUTSTANDING_FLAG = "Outstanding project";
/** Au-delà, la fiche a été remplie bien après le créneau : durée non représentative. */
const MAX_DURATION_MINUTES = 4 * 60;

function countLogins(logins: Iterable<string>, exclude: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const login of logins) {
    if (login === exclude) continue;
    counts.set(login, (counts.get(login) ?? 0) + 1);
  }
  return counts;
}

// Les plus fréquents d'abord, à égalité par ordre alphabétique (résultat stable).
function top(counts: Map<string, number>, limit: number): PeerCount[] {
  return [...counts]
    .map(([login, count]) => ({ login, count }))
    .sort((a, b) => b.count - a.count || a.login.localeCompare(b.login))
    .slice(0, limit);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function durationMinutes(e: Evaluation): number | null {
  if (e.beginAt === null || e.filledAt === null) return null;
  const minutes = (Date.parse(e.filledAt) - Date.parse(e.beginAt)) / 60_000;
  return Number.isFinite(minutes) && minutes > 0 && minutes <= MAX_DURATION_MINUTES
    ? minutes
    : null;
}

/** Qui te corrige, qui tu corriges, et comment, sur les échantillons récents. */
export function analyzeCorrections(
  given: readonly Evaluation[],
  received: readonly Evaluation[],
  selfLogin: string,
): CorrectionReport {
  const correctors = countLogins(
    received.flatMap((e) => (e.corrector === null ? [] : [e.corrector])),
    selfLogin,
  );
  // Une correction de groupe compte une fois pour chaque membre corrigé.
  const corrected = countLogins(
    given.flatMap((e) => e.correcteds),
    selfLogin,
  );
  const marks = received.flatMap((e) => (e.finalMark === null ? [] : [e.finalMark]));
  const durations = given.flatMap((e) => {
    const d = durationMinutes(e);
    return d === null ? [] : [d];
  });

  return {
    averageMarkReceived:
      marks.length === 0 ? null : marks.reduce((a, b) => a + b, 0) / marks.length,
    outstandingReceived: received.filter((e) => e.flag === OUTSTANDING_FLAG).length,
    receivedSample: received.length,
    topCorrectors: top(correctors, TOP_PEERS),
    topCorrected: top(corrected, TOP_PEERS),
    mutual: [...correctors.keys()].filter((l) => corrected.has(l)).sort(),
    medianDurationMinutes: median(durations),
  };
}
