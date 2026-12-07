/**
 * Estimation des jours de blackhole gagnés en passant de `fromXp` à `toXp`.
 *
 * Règle non officielle, reconstituée par la communauté :
 * jours = 483 × ((xp / 49 980)^0,45), différence entre l'après et l'avant,
 * l'XP étant plafonnée à 78 909 (niveau 8,41) au-delà duquel on ne gagne plus
 * de jours. Source : « 42 Black Hole Deep Dive » (B. Merchin, Medium).
 */
export const BLACKHOLE_SCALE_DAYS = 483;
export const BLACKHOLE_REFERENCE_XP = 49_980;
export const BLACKHOLE_EXPONENT = 0.45;
export const BLACKHOLE_MAX_XP = 78_909;

function curve(xp: number): number {
  const capped = Math.min(Math.max(xp, 0), BLACKHOLE_MAX_XP);
  return BLACKHOLE_SCALE_DAYS * (capped / BLACKHOLE_REFERENCE_XP) ** BLACKHOLE_EXPONENT;
}

export function blackholeDaysGained(fromXp: number, toXp: number): number {
  if (!Number.isFinite(fromXp) || !Number.isFinite(toXp)) {
    throw new RangeError(`XP invalide : ${fromXp} → ${toXp}`);
  }
  return Math.max(0, curve(toXp) - curve(fromXp));
}
