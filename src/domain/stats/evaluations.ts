export interface Evaluation {
  /** Note finale, null si l'évaluation n'est pas terminée. */
  finalMark: number | null;
  beginAt: string | null;
  /** Drapeau de la correction (« Ok », « Outstanding project »…). */
  flag: string | null;
  /** Date ISO à laquelle la fiche de correction a été remplie. */
  filledAt: string | null;
  /** Login du correcteur, null s'il est masqué ou absent. */
  corrector: string | null;
  /** Logins des corrigés (masqués exclus). */
  correcteds: string[];
}

export interface EvaluationInput {
  givenTotal: number;
  receivedTotal: number;
  /** Échantillon des dernières évaluations faites en tant que correcteur. */
  recentGiven: readonly Evaluation[];
  /** Échantillon des dernières évaluations reçues. */
  recentReceived: readonly Evaluation[];
}

export interface EvaluationSummary {
  givenTotal: number;
  receivedTotal: number;
  /** Évaluations faites pour une reçue, null si aucune reçue. */
  givenPerReceived: number | null;
  /** Moyenne des notes données dans l'échantillon, null si aucune note. */
  averageMarkGiven: number | null;
  givenLast30Days: number;
  outstandingGiven: number;
  sampleSize: number;
}

const OUTSTANDING_FLAG = "Outstanding project";

export function summarizeEvaluations(
  input: EvaluationInput,
  now: Date,
): EvaluationSummary {
  const { givenTotal, receivedTotal, recentGiven } = input;
  for (const [name, value] of [
    ["givenTotal", givenTotal],
    ["receivedTotal", receivedTotal],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new RangeError(`${name} invalide : ${value}`);
    }
  }

  const marks = recentGiven.flatMap((e) => (e.finalMark === null ? [] : [e.finalMark]));
  const since = now.getTime() - 30 * 86_400_000;

  return {
    givenTotal,
    receivedTotal,
    givenPerReceived: receivedTotal === 0 ? null : givenTotal / receivedTotal,
    averageMarkGiven:
      marks.length === 0 ? null : marks.reduce((a, b) => a + b, 0) / marks.length,
    givenLast30Days: recentGiven.filter((e) => {
      const time = e.beginAt === null ? Number.NaN : Date.parse(e.beginAt);
      return time >= since && time <= now.getTime();
    }).length,
    outstandingGiven: recentGiven.filter((e) => e.flag === OUTSTANDING_FLAG).length,
    sampleSize: recentGiven.length,
  };
}
