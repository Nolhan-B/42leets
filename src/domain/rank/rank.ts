export interface ProjectRank {
  /** Position dans l'ordre de validation, 1 = premier. */
  rank: number;
  /** Nombre total d'étudiants ayant validé le projet. */
  total: number;
  /** Part des étudiants validés avant ou avec toi, en pourcentage (0 à 100). */
  topPercent: number;
}

/**
 * Rang de validation : nombre d'étudiants validés strictement avant toi, + 1.
 * Le total vient d'une autre requête, faite plus tard : s'il est incohérent
 * (inférieur au rang), on le ramène au rang.
 */
export function projectRank(validatedBefore: number, totalValidated: number): ProjectRank {
  if (!Number.isInteger(validatedBefore) || validatedBefore < 0) {
    throw new RangeError(`Nombre de validations antérieures invalide : ${validatedBefore}`);
  }
  if (!Number.isInteger(totalValidated) || totalValidated < 0) {
    throw new RangeError(`Total de validations invalide : ${totalValidated}`);
  }
  const rank = validatedBefore + 1;
  const total = Math.max(totalValidated, rank);
  return { rank, total, topPercent: (rank / total) * 100 };
}
