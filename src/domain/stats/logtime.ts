import { addDays, daysBetween, isDay, startOfWeek } from "./dates";

/** Secondes de présence par jour (« AAAA-MM-JJ »). */
export type DailyLogtime = Record<string, number>;

export interface WeeklyLogtime {
  /** Lundi de la semaine. */
  weekStart: string;
  seconds: number;
}

export interface LogtimeSummary {
  totalSeconds: number;
  last7DaysSeconds: number;
  last30DaysSeconds: number;
  currentMonthSeconds: number;
  activeDays: number;
  bestDay: { day: string; seconds: number } | null;
  /** Jours consécutifs de présence, jusqu'à aujourd'hui ou hier. */
  currentStreakDays: number;
  /** Les `weeks` dernières semaines, de la plus ancienne à la courante. */
  weekly: WeeklyLogtime[];
}

/**
 * Résume le temps de présence au campus à partir du détail par jour.
 * `today` est fourni par l'appelant pour garder la fonction déterministe.
 */
export function summarizeLogtime(
  daily: DailyLogtime,
  today: string,
  weeks = 12,
): LogtimeSummary {
  if (!isDay(today)) {
    throw new RangeError(`Jour invalide : ${today}`);
  }
  if (!Number.isInteger(weeks) || weeks < 1) {
    throw new RangeError(`Nombre de semaines invalide : ${weeks}`);
  }

  const entries = Object.entries(daily).filter(
    ([day, seconds]) => isDay(day) && Number.isFinite(seconds) && seconds > 0,
  );

  const currentWeek = startOfWeek(today);
  const firstWeek = addDays(currentWeek, -7 * (weeks - 1));
  const weekly: WeeklyLogtime[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(firstWeek, 7 * i),
    seconds: 0,
  }));

  let totalSeconds = 0;
  let last7DaysSeconds = 0;
  let last30DaysSeconds = 0;
  let currentMonthSeconds = 0;
  let bestDay: LogtimeSummary["bestDay"] = null;

  for (const [day, seconds] of entries) {
    if (day > today) continue;
    const age = daysBetween(day, today);
    totalSeconds += seconds;
    if (age < 7) last7DaysSeconds += seconds;
    if (age < 30) last30DaysSeconds += seconds;
    if (day.slice(0, 7) === today.slice(0, 7)) currentMonthSeconds += seconds;
    if (!bestDay || seconds > bestDay.seconds) bestDay = { day, seconds };
    if (day >= firstWeek) {
      const index = daysBetween(firstWeek, startOfWeek(day)) / 7;
      weekly[index].seconds += seconds;
    }
  }

  return {
    totalSeconds,
    last7DaysSeconds,
    last30DaysSeconds,
    currentMonthSeconds,
    activeDays: entries.filter(([day]) => day <= today).length,
    bestDay,
    currentStreakDays: streak(new Set(entries.map(([day]) => day)), today),
    weekly,
  };
}

function streak(activeDays: Set<string>, today: string): number {
  // Pas encore venu aujourd'hui : la série d'hier compte toujours.
  let day = activeDays.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (activeDays.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  day: string;
  seconds: number;
  level: HeatLevel;
  /** Jour pas encore arrivé (fin de la semaine courante). */
  future: boolean;
}

/** Paliers en heures : 0, moins de 2 h, moins de 4 h, moins de 7 h, 7 h et plus. */
const HEAT_THRESHOLDS_HOURS = [2, 4, 7];

export function heatLevel(seconds: number): HeatLevel {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const hours = seconds / 3600;
  const index = HEAT_THRESHOLDS_HOURS.findIndex((t) => hours < t);
  return (index === -1 ? 4 : index + 1) as HeatLevel;
}

/**
 * Grille de présence façon GitHub : une colonne par semaine (lundi en haut),
 * les `weeks` dernières semaines, la semaine courante en dernier.
 */
export function logtimeHeatmap(daily: DailyLogtime, today: string, weeks = 53): HeatmapCell[][] {
  if (!isDay(today)) {
    throw new RangeError(`Jour invalide : ${today}`);
  }
  if (!Number.isInteger(weeks) || weeks < 1) {
    throw new RangeError(`Nombre de semaines invalide : ${weeks}`);
  }
  const firstMonday = addDays(startOfWeek(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(firstMonday, w * 7 + d);
      const raw = daily[day];
      const seconds = day <= today && Number.isFinite(raw) && raw > 0 ? raw : 0;
      return { day, seconds, level: heatLevel(seconds), future: day > today };
    }),
  );
}
