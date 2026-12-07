// Jours manipulés comme des chaînes « AAAA-MM-JJ » en UTC : pas de fuseau
// horaire, comparaison et tri lexicographiques corrects.

const DAY_MS = 86_400_000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDay(value: string): boolean {
  if (!DAY_PATTERN.test(value)) return false;
  // Date.parse accepte « 2026-02-30 » (décalé au 2 mars) : on vérifie l'aller-retour.
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, offset: number): string {
  return toDay(new Date(Date.parse(`${day}T00:00:00Z`) + offset * DAY_MS));
}

/** Lundi de la semaine du jour donné. */
export function startOfWeek(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = dimanche
  return addDays(day, -((weekday + 6) % 7));
}

/** Nombre de jours de `from` à `to` (positif si `to` est après). */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS,
  );
}
