import { describe, expect, it } from "vitest";
import type { ProjectAttempt } from "../student/student";
import { LevelTable } from "../xp/level-table";
import { levelAt, rebuildXpHistory } from "./xp-history";

// Barème fictif : niveau 0 = 0 XP, 1 = 1000, 2 = 3000, 3 = 6000.
const table = new LevelTable([
  { level: 0, experience: 0 },
  { level: 1, experience: 1000 },
  { level: 2, experience: 3000 },
  { level: 3, experience: 6000 },
]);

function attempt(overrides: Partial<ProjectAttempt> & { projectId: number }): ProjectAttempt {
  return {
    name: `p${overrides.projectId}`,
    parentId: null,
    status: "finished",
    finalMark: 100,
    validated: true,
    markedAt: "2026-01-01T00:00:00Z",
    startedAt: null,
    retries: 0,
    ...overrides,
  };
}

const xp = new Map([
  [1, 1000],
  [2, 2000],
  [3, 3000],
]);

describe("rebuildXpHistory", () => {
  it("renvoie un historique vide sans projet", () => {
    expect(rebuildXpHistory([], xp, table)).toEqual([]);
  });

  it("trie par date de correction, quel que soit l'ordre d'entrée", () => {
    const history = rebuildXpHistory(
      [
        attempt({ projectId: 2, markedAt: "2026-03-01T00:00:00Z" }),
        attempt({ projectId: 1, markedAt: "2026-01-01T00:00:00Z" }),
      ],
      xp,
      table,
    );
    expect(history.map((p) => p.projectName)).toEqual(["p1", "p2"]);
  });

  it("cumule l'XP et calcule le niveau à chaque point", () => {
    const history = rebuildXpHistory(
      [
        attempt({ projectId: 1, markedAt: "2026-01-01T00:00:00Z" }),
        attempt({ projectId: 2, markedAt: "2026-02-01T00:00:00Z", finalMark: 50 }),
      ],
      xp,
      table,
    );
    expect(history).toEqual([
      { date: "2026-01-01T00:00:00Z", projectName: "p1", experienceGained: 1000, totalExperience: 1000, level: 1 },
      { date: "2026-02-01T00:00:00Z", projectName: "p2", experienceGained: 1000, totalExperience: 2000, level: 1.5 },
    ]);
  });

  it("applique la note à la difficulté", () => {
    const [point] = rebuildXpHistory([attempt({ projectId: 2, finalMark: 80 })], xp, table);
    expect(point.experienceGained).toBeCloseTo(1600);
  });

  it("ramène une note supérieure à 125 à 125", () => {
    const [point] = rebuildXpHistory([attempt({ projectId: 1, finalMark: 200 })], xp, table);
    expect(point.experienceGained).toBeCloseTo(1250);
  });

  it("ramène une note négative à 0 (point à 0 XP conservé)", () => {
    const [point] = rebuildXpHistory([attempt({ projectId: 1, finalMark: -5 })], xp, table);
    expect(point.experienceGained).toBe(0);
  });

  it("garde une note à 0 validée", () => {
    expect(rebuildXpHistory([attempt({ projectId: 1, finalMark: 0 })], xp, table)).toHaveLength(1);
  });

  it("exclut les projets non validés", () => {
    expect(rebuildXpHistory([attempt({ projectId: 1, validated: false })], xp, table)).toEqual([]);
  });

  it("exclut les projets sans date de correction", () => {
    expect(rebuildXpHistory([attempt({ projectId: 1, markedAt: null })], xp, table)).toEqual([]);
  });

  it("exclut les projets à date illisible", () => {
    expect(rebuildXpHistory([attempt({ projectId: 1, markedAt: "zzz" })], xp, table)).toEqual([]);
  });

  it("exclut les projets sans note", () => {
    expect(rebuildXpHistory([attempt({ projectId: 1, finalMark: null })], xp, table)).toEqual([]);
  });

  it("exclut les projets dont l'XP est inconnue ou nulle", () => {
    const partial = new Map([[1, 0]]);
    expect(rebuildXpHistory([attempt({ projectId: 1 }), attempt({ projectId: 99 })], partial, table)).toEqual([]);
  });

  it("plafonne le niveau au maximum du barème", () => {
    const history = rebuildXpHistory([attempt({ projectId: 3, finalMark: 125 })], new Map([[3, 100_000]]), table);
    expect(history[0].level).toBe(3);
  });
});

describe("levelAt", () => {
  const point = (date: string, level: number) => ({
    date,
    projectName: "p",
    experienceGained: 0,
    totalExperience: 0,
    level,
  });
  const points = [point("2026-01-10T00:00:00Z", 1), point("2026-03-01T00:00:00Z", 2.5)];

  it("vaut 0 avant la première validation", () => {
    expect(levelAt(points, Date.parse("2026-01-09T23:59:59Z"))).toBe(0);
  });

  it("prend le niveau d'une validation à l'instant exact", () => {
    expect(levelAt(points, Date.parse("2026-01-10T00:00:00Z"))).toBe(1);
  });

  it("garde le dernier niveau atteint entre deux validations et après la dernière", () => {
    expect(levelAt(points, Date.parse("2026-02-15T00:00:00Z"))).toBe(1);
    expect(levelAt(points, Date.parse("2027-01-01T00:00:00Z"))).toBe(2.5);
  });

  it("vaut 0 sans aucun point", () => {
    expect(levelAt([], Date.now())).toBe(0);
  });
});
