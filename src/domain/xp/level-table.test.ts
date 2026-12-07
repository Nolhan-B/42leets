import { describe, expect, it } from "vitest";
import { LevelTable } from "./level-table";

// Barème fictif : niveau 0 = 0 XP, 1 = 100, 2 = 300, 3 = 600.
const thresholds = [
  { level: 0, experience: 0 },
  { level: 1, experience: 100 },
  { level: 2, experience: 300 },
  { level: 3, experience: 600 },
];
const table = new LevelTable(thresholds);

describe("LevelTable.levelFromExperience", () => {
  it("donne le niveau 0 pour 0 XP", () => {
    expect(table.levelFromExperience(0)).toBe(0);
  });

  it.each([
    [100, 1],
    [300, 2],
  ])("donne le niveau entier exact sur le palier %i XP", (xp, level) => {
    expect(table.levelFromExperience(xp)).toBe(level);
  });

  it("interpole linéairement entre deux paliers", () => {
    expect(table.levelFromExperience(50)).toBeCloseTo(0.5);
    expect(table.levelFromExperience(200)).toBeCloseTo(1.5);
    expect(table.levelFromExperience(450)).toBeCloseTo(2.5);
    expect(table.levelFromExperience(150)).toBeCloseTo(1.25);
  });

  it("donne le niveau max sur le dernier palier", () => {
    expect(table.levelFromExperience(600)).toBe(3);
  });

  it("plafonne au niveau max au-delà du dernier palier", () => {
    expect(table.levelFromExperience(100000)).toBe(3);
  });

  it("refuse une XP négative", () => {
    expect(() => table.levelFromExperience(-1)).toThrow(RangeError);
  });

  it.each([NaN, Infinity, -Infinity])("refuse l'XP %s", (xp) => {
    expect(() => table.levelFromExperience(xp)).toThrow(RangeError);
  });
});

describe("LevelTable.experienceFromLevel", () => {
  it.each([
    [0, 0],
    [1, 100],
    [2, 300],
    [3, 600],
  ])("donne l'XP exacte du palier niveau %i", (level, xp) => {
    expect(table.experienceFromLevel(level)).toBe(xp);
  });

  it("interpole linéairement entre deux paliers", () => {
    expect(table.experienceFromLevel(0.5)).toBeCloseTo(50);
    expect(table.experienceFromLevel(1.5)).toBeCloseTo(200);
    expect(table.experienceFromLevel(2.25)).toBeCloseTo(450 - 75);
  });

  it("refuse un niveau négatif", () => {
    expect(() => table.experienceFromLevel(-0.1)).toThrow(RangeError);
  });

  it("refuse un niveau supérieur au niveau max", () => {
    expect(() => table.experienceFromLevel(3.01)).toThrow(RangeError);
  });

  it.each([NaN, Infinity])("refuse le niveau %s", (level) => {
    expect(() => table.experienceFromLevel(level)).toThrow(RangeError);
  });

  it.each([0, 0.1, 0.5, 1, 1.37, 2.5, 2.99, 3])(
    "revient au même niveau après un aller-retour niveau → XP → niveau (%s)",
    (level) => {
      const back = table.levelFromExperience(table.experienceFromLevel(level));
      expect(back).toBeCloseTo(level, 9);
    },
  );
});

describe("LevelTable propriétés", () => {
  it("expose le niveau max et l'XP max", () => {
    expect(table.maxLevel).toBe(3);
    expect(table.maxExperience).toBe(600);
  });
});

describe("LevelTable constructeur", () => {
  it("refuse un barème vide", () => {
    expect(() => new LevelTable([])).toThrow();
  });

  it("refuse un barème à un seul palier", () => {
    expect(() => new LevelTable([{ level: 0, experience: 0 }])).toThrow(
      /deux paliers/,
    );
  });

  it("refuse un barème dont un niveau manque", () => {
    expect(
      () =>
        new LevelTable([
          { level: 0, experience: 0 },
          { level: 1, experience: 100 },
          { level: 3, experience: 600 },
        ]),
    ).toThrow(/niveau 2 manquant/);
  });

  it("refuse un barème qui ne commence pas au niveau 0", () => {
    expect(
      () =>
        new LevelTable([
          { level: 1, experience: 100 },
          { level: 2, experience: 300 },
        ]),
    ).toThrow(/niveau 0 manquant/);
  });

  it("refuse un niveau 0 qui ne vaut pas 0 XP", () => {
    expect(
      () =>
        new LevelTable([
          { level: 0, experience: 10 },
          { level: 1, experience: 100 },
        ]),
    ).toThrow(/niveau 0/i);
  });

  it("refuse une XP égale entre deux niveaux", () => {
    expect(
      () =>
        new LevelTable([
          { level: 0, experience: 0 },
          { level: 1, experience: 100 },
          { level: 2, experience: 100 },
        ]),
    ).toThrow(/non croissante/);
  });

  it("refuse une XP décroissante", () => {
    expect(
      () =>
        new LevelTable([
          { level: 0, experience: 0 },
          { level: 1, experience: 100 },
          { level: 2, experience: 50 },
        ]),
    ).toThrow(/non croissante/);
  });

  it("accepte des paliers fournis dans le désordre", () => {
    const shuffled = new LevelTable([thresholds[2], thresholds[0], thresholds[3], thresholds[1]]);
    expect(shuffled.maxLevel).toBe(3);
    expect(shuffled.levelFromExperience(200)).toBeCloseTo(1.5);
  });

  it("ne modifie pas le tableau de paliers fourni", () => {
    const input = [thresholds[1], thresholds[0]];
    new LevelTable(input);
    expect(input[0].level).toBe(1);
  });
});
