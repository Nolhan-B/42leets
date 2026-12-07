export interface LevelThreshold {
  level: number;
  experience: number;
}

/**
 * Barème XP → niveau d'un cursus.
 * Entre deux paliers, la progression est linéaire : niveau 3.5 = mi-chemin
 * entre l'XP du niveau 3 et celle du niveau 4.
 */
export class LevelTable {
  private readonly thresholds: readonly LevelThreshold[];

  constructor(thresholds: readonly LevelThreshold[]) {
    LevelTable.assertValid(thresholds);
    this.thresholds = [...thresholds].sort((a, b) => a.level - b.level);
  }

  get maxLevel(): number {
    return this.thresholds[this.thresholds.length - 1].level;
  }

  get maxExperience(): number {
    return this.thresholds[this.thresholds.length - 1].experience;
  }

  /** Niveau décimal pour une XP totale. Plafonné au dernier palier connu. */
  levelFromExperience(experience: number): number {
    if (!Number.isFinite(experience) || experience < 0) {
      throw new RangeError(`XP invalide : ${experience}`);
    }
    if (experience >= this.maxExperience) {
      return this.maxLevel;
    }
    const nextIndex = this.thresholds.findIndex(
      (t) => experience < t.experience,
    );
    const current = this.thresholds[nextIndex - 1];
    const next = this.thresholds[nextIndex];
    const progress =
      (experience - current.experience) / (next.experience - current.experience);
    return current.level + progress;
  }

  /** XP totale correspondant à un niveau décimal. */
  experienceFromLevel(level: number): number {
    if (!Number.isFinite(level) || level < 0 || level > this.maxLevel) {
      throw new RangeError(
        `Niveau invalide : ${level} (attendu entre 0 et ${this.maxLevel})`,
      );
    }
    if (level === this.maxLevel) {
      return this.maxExperience;
    }
    const base = Math.floor(level);
    const current = this.thresholds[base];
    const next = this.thresholds[base + 1];
    return (
      current.experience + (next.experience - current.experience) * (level - base)
    );
  }

  private static assertValid(thresholds: readonly LevelThreshold[]): void {
    if (thresholds.length < 2) {
      throw new Error("Le barème doit contenir au moins deux paliers");
    }
    const sorted = [...thresholds].sort((a, b) => a.level - b.level);
    sorted.forEach((t, i) => {
      if (t.level !== i) {
        throw new Error(`Barème incomplet : niveau ${i} manquant`);
      }
      if (i === 0 && t.experience !== 0) {
        throw new Error("Le niveau 0 doit valoir 0 XP");
      }
      if (i > 0 && t.experience <= sorted[i - 1].experience) {
        throw new Error(`XP non croissante au niveau ${t.level}`);
      }
    });
  }
}
