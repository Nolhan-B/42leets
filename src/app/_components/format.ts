const hoursFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const dayFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const decimalFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** 12 h 30 ; au-delà de 100 h, les minutes n'apportent plus rien. */
export function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 100 || minutes === 0) return `${hoursFormat.format(hours)} h`;
  return hours === 0 ? `${minutes} min` : `${hours} h ${String(minutes).padStart(2, "0")}`;
}

export function formatDay(day: string): string {
  return dayFormat.format(new Date(day.length === 10 ? `${day}T00:00:00Z` : day));
}

export function formatDate(date: string): string {
  return dateFormat.format(new Date(date));
}

export function formatDecimal(value: number): string {
  return decimalFormat.format(value);
}

const levelFormat = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const xpFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** Tronque comme l'intra : 7,999 s'affiche 7,99 et non 8,00. */
export function formatLevel(level: number): string {
  return levelFormat.format(Math.floor(level * 100) / 100);
}

export function formatXp(xp: number): string {
  return xpFormat.format(Math.round(xp));
}
