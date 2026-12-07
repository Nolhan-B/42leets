export const MIN_GRADE = 0;
export const MAX_GRADE = 125;
/** Bonus coalition : +4,2 % d'XP sur le projet. */
export const COALITION_BONUS_MULTIPLIER = 1.042;

/**
 * XP gagnée sur un projet : difficulté × note / 100, avec le bonus coalition
 * éventuel. Une note de 125 donne donc 125 % de la difficulté.
 */
export function projectExperience(
  difficulty: number,
  grade: number,
  coalitionBonus: boolean,
): number {
  if (!Number.isFinite(difficulty) || difficulty < 0) {
    throw new RangeError(`Difficulté invalide : ${difficulty}`);
  }
  if (!Number.isFinite(grade) || grade < MIN_GRADE || grade > MAX_GRADE) {
    throw new RangeError(
      `Note invalide : ${grade} (attendue entre ${MIN_GRADE} et ${MAX_GRADE})`,
    );
  }
  const bonus = coalitionBonus ? COALITION_BONUS_MULTIPLIER : 1;
  return difficulty * (grade / 100) * bonus;
}
