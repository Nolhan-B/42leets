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
