import { describe, expect, it } from "vitest";
import { getLevelThresholds } from "@/infra/catalog/static-catalog";
import { LevelTable } from "../xp/level-table";
import { LEVEL_MILESTONES, PROJECTION_WINDOW_DAYS, projectLevel } from "./projection";
import type { XpHistoryPoint } from "./xp-history";

const DAY_MS = 86_400_000;
const NOW = new Date("2026-12-07T12:00:00.000Z");

/** Barème de test : 1000 XP par niveau, de 0 à 30. */
const table = new LevelTable(
  Array.from({ length: 31 }, (_, level) => ({ level, experience: level * 1000 })),
);

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString();
}

function point(date: string, experienceGained: number): XpHistoryPoint {
  return { date, projectName: "p", experienceGained, totalExperience: 0, level: 0 };
}

const levelsOf = (current: number, t = table) =>
  projectLevel([], current, t, NOW).milestones.map((m) => m.level);

describe("projectLevel", () => {
  describe("fenêtre", () => {
    it("somme l'XP des projets de la fenêtre et en déduit l'XP par jour", () => {
      const p = projectLevel([point(daysAgo(10), 600), point(daysAgo(20), 300)], 5, table, NOW, 30);
      expect(p.windowDays).toBe(30);
      expect(p.windowExperience).toBe(900);
      expect(p.experiencePerDay).toBe(30);
    });

    it("utilise 90 jours par défaut", () => {
      const p = projectLevel([], 5, table, NOW);
      expect(PROJECTION_WINDOW_DAYS).toBe(90);
      expect(p.windowDays).toBe(90);
    });

    it("exclut la borne de début de fenêtre", () => {
      const p = projectLevel([point(daysAgo(30), 500)], 5, table, NOW, 30);
      expect(p.windowExperience).toBe(0);
    });

    it("inclut un point juste après la borne de début", () => {
      const date = new Date(NOW.getTime() - 30 * DAY_MS + 1).toISOString();
      const p = projectLevel([point(date, 500)], 5, table, NOW, 30);
      expect(p.windowExperience).toBe(500);
    });

    it("inclut un point daté exactement de maintenant", () => {
      const p = projectLevel([point(NOW.toISOString(), 500)], 5, table, NOW, 30);
      expect(p.windowExperience).toBe(500);
    });

    it("ignore les points futurs", () => {
      const future = new Date(NOW.getTime() + 1).toISOString();
      const p = projectLevel([point(future, 500)], 5, table, NOW, 30);
      expect(p.windowExperience).toBe(0);
    });

    it("ignore les points antérieurs à la fenêtre", () => {
      const p = projectLevel([point(daysAgo(200), 500)], 5, table, NOW, 30);
      expect(p.windowExperience).toBe(0);
    });

    it("ignore les points dont la date est illisible", () => {
      const p = projectLevel([point("n'importe quoi", 500)], 5, table, NOW, 30);
      expect(p.windowExperience).toBe(0);
    });
  });

  describe("paliers", () => {
    it("propose le niveau entier suivant puis les paliers 10, 17 et 21", () => {
      expect(LEVEL_MILESTONES).toEqual([10, 17, 21]);
      expect(levelsOf(5.4)).toEqual([6, 10, 17, 21]);
    });

    it("dédoublonne quand le niveau suivant est déjà un palier", () => {
      expect(levelsOf(9.2)).toEqual([10, 17, 21]);
    });

    it("exclut les paliers déjà atteints", () => {
      expect(levelsOf(17.5)).toEqual([18, 21]);
    });

    it("exclut un palier égal au niveau actuel", () => {
      expect(levelsOf(10)).toEqual([11, 17, 21]);
    });

    it("passe au niveau entier suivant à partir d'un niveau entier", () => {
      expect(levelsOf(3)).toEqual([4, 10, 17, 21]);
    });

    it("trie les paliers par ordre croissant", () => {
      const levels = levelsOf(0);
      expect(levels).toEqual([...levels].sort((a, b) => a - b));
    });

    it("ne dépasse pas le niveau maximal du barème", () => {
      const small = new LevelTable(
        Array.from({ length: 13 }, (_, level) => ({ level, experience: level * 1000 })),
      );
      expect(levelsOf(5, small)).toEqual([6, 10]);
    });

    it("n'a aucun palier au niveau maximal", () => {
      expect(levelsOf(30)).toEqual([]);
    });

    it("garde le niveau maximal comme dernier palier quand il est suivant", () => {
      expect(levelsOf(29.5)).toEqual([30]);
    });
  });

  describe("dates estimées", () => {
    it("renvoie des dates null quand le rythme est nul", () => {
      const p = projectLevel([], 5, table, NOW);
      expect(p.experiencePerDay).toBe(0);
      expect(p.milestones.length).toBeGreaterThan(0);
      for (const m of p.milestones) {
        expect(m.reachedAt).toBeNull();
        expect(m.daysAway).toBeNull();
      }
    });

    it("renvoie des dates null quand les points sont tous hors fenêtre", () => {
      const p = projectLevel([point(daysAgo(500), 9999)], 5, table, NOW);
      expect(p.milestones.every((m) => m.reachedAt === null)).toBe(true);
    });

    it("renvoie des dates null quand le rythme est négatif", () => {
      const p = projectLevel([point(daysAgo(1), -100)], 5, table, NOW, 10);
      expect(p.milestones.every((m) => m.daysAway === null)).toBe(true);
    });

    it("calcule le nombre de jours et la date d'arrivée", () => {
      // 100 XP/jour : 1000 XP restants pour passer de 5 à 6 => 10 jours.
      const p = projectLevel([point(daysAgo(1), 1000)], 5, table, NOW, 10);
      expect(p.experiencePerDay).toBe(100);
      expect(p.milestones[0]).toEqual({
        level: 6,
        daysAway: 10,
        reachedAt: new Date(NOW.getTime() + 10 * DAY_MS).toISOString(),
      });
    });

    it("arrondit les jours au supérieur", () => {
      // 300 XP/jour, 1000 XP restants => 3.33 jours => 4.
      const p = projectLevel([point(daysAgo(1), 3000)], 5, table, NOW, 10);
      expect(p.milestones[0].daysAway).toBe(4);
    });

    it("ne rajoute pas de jour quand le résultat est exact", () => {
      const p = projectLevel([point(daysAgo(1), 5000)], 5, table, NOW, 10);
      expect(p.milestones[0].daysAway).toBe(2);
    });

    it("part de l'XP réelle du niveau décimal courant", () => {
      // Niveau 5.5 = 5500 XP ; niveau 6 = 6000 ; 500 XP restants à 100/jour.
      const p = projectLevel([point(daysAgo(1), 1000)], 5.5, table, NOW, 10);
      expect(p.milestones[0]).toMatchObject({ level: 6, daysAway: 5 });
    });

    it("calcule les paliers lointains depuis le niveau courant", () => {
      const p = projectLevel([point(daysAgo(1), 1000)], 5, table, NOW, 10);
      expect(p.milestones.find((m) => m.level === 21)?.daysAway).toBe(160);
    });

    it("renvoie des jours croissants avec les paliers", () => {
      const p = projectLevel([point(daysAgo(1), 777)], 2, table, NOW, 10);
      const days = p.milestones.map((m) => m.daysAway as number);
      expect(days).toEqual([...days].sort((a, b) => a - b));
    });
  });

  describe("niveau courant hors bornes", () => {
    it("borne un niveau négatif à 0", () => {
      const p = projectLevel([], -3, table, NOW);
      expect(p.milestones.map((m) => m.level)).toEqual([1, 10, 17, 21]);
    });

    it("borne un niveau supérieur au maximum sans lever d'erreur", () => {
      const p = projectLevel([], 99, table, NOW);
      expect(p.milestones).toEqual([]);
    });
  });

  describe("windowDays invalide", () => {
    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      "lève une RangeError pour %s",
      (windowDays) => {
        expect(() => projectLevel([], 5, table, NOW, windowDays)).toThrow(RangeError);
      },
    );
  });

  describe("avec le barème réel", () => {
    const real = new LevelTable(getLevelThresholds());

    it("projette des paliers croissants dans la limite du barème", () => {
      const p = projectLevel([point(daysAgo(5), 5000)], 8.3, real, NOW);
      expect(p.milestones[0].level).toBe(9);
      expect(p.milestones.map((m) => m.level)).toContain(10);
      for (const m of p.milestones) {
        expect(m.level).toBeLessThanOrEqual(real.maxLevel);
        expect(m.daysAway).toBeGreaterThan(0);
      }
    });

    it("cohérence : atteindre le palier au bout de daysAway jours donne au moins ce niveau", () => {
      const history = [point(daysAgo(5), 5000)];
      const p = projectLevel(history, 8.3, real, NOW);
      const m = p.milestones[0];
      const xp = real.experienceFromLevel(8.3) + p.experiencePerDay * (m.daysAway as number);
      expect(real.levelFromExperience(xp)).toBeGreaterThanOrEqual(m.level);
    });
  });
});
