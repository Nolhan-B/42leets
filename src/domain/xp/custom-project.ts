/** Projet ajouté à la main, absent du catalogue (autre cursus, stage…). */
export const CUSTOM_NAME_MAX_LENGTH = 60;
/** Garde-fou contre les fautes de frappe : aucun projet 42 n'en vaut autant. */
export const CUSTOM_EXPERIENCE_MAX = 100_000;

export function isValidCustomName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length > 0 && trimmed.length <= CUSTOM_NAME_MAX_LENGTH;
}

export function isValidCustomExperience(experience: number): boolean {
  return (
    Number.isFinite(experience) &&
    experience >= 0 &&
    experience <= CUSTOM_EXPERIENCE_MAX
  );
}
