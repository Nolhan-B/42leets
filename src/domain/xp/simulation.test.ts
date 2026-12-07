import { describe, expect, it } from "vitest";
import { LevelTable } from "./level-table";
import { simulateProgression, type PlannedProject } from "./simulation";

const table = new LevelTable([
  { level: 0, experience: 0 },
  { level: 1, experience: 100 },
  { level: 2, experience: 300 },
  { level: 3, experience: 600 },
]);

function project(overrides: Partial<PlannedProject> = {}): PlannedProject {
  return {
    projectId: 1,
    name: "Projet",
    difficulty: 100,
    grade: 100,
    coalitionBonus: false,
    ...overrides,
  };
}

describe("simulateProgression", () => {
  it("ne change rien quand la liste est vide", () => {
    const result = simulateProgression(table, 1.5, []);
    expect(result.steps).toEqual([]);
    expect(result.totalExperienceGained).toBe(0);
    expect(result.startLevel).toBe(1.5);
    expect(result.finalLevel).toBeCloseTo(1.5);
  });

  it("calcule le niveau après un projet depuis le niveau de départ", () => {
    const result = simulateProgression(table, 0, [project({ difficulty: 150 })]);
    expect(result.steps[0].experienceGained).toBeCloseTo(150);
    expect(result.steps[0].levelAfter).toBeCloseTo(1.25);
    expect(result.finalLevel).toBeCloseTo(1.25);
  });

  it("cumule l'XP dans l'ordre et donne le niveau après chaque étape", () => {
    const result = simulateProgression(table, 0, [
      project({ projectId: 1, difficulty: 100 }),
      project({ projectId: 2, difficulty: 200 }),
      project({ projectId: 3, difficulty: 100, grade: 50 }),
    ]);
    expect(result.steps.map((s) => s.project.projectId)).toEqual([1, 2, 3]);
    expect(result.steps.map((s) => s.levelAfter)).toEqual([
      expect.closeTo(1),
      expect.closeTo(2),
      expect.closeTo(2.1666666, 5),
    ]);
  });

  it("additionne l'XP gagnée dans le total", () => {
    const result = simulateProgression(table, 0, [
      project({ difficulty: 100 }),
      project({ difficulty: 200, grade: 50 }),
      project({ difficulty: 100, coalitionBonus: true }),
    ]);
    expect(result.totalExperienceGained).toBeCloseTo(100 + 100 + 104.2);
  });

  it("part de l'XP du niveau de départ décimal", () => {
    const result = simulateProgression(table, 1.5, [project({ difficulty: 100 })]);
    // 200 + 100 = 300 XP => niveau 2
    expect(result.finalLevel).toBeCloseTo(2);
  });

  it("plafonne au niveau max quand l'XP dépasse le barème", () => {
    const result = simulateProgression(table, 2.9, [project({ difficulty: 5000 })]);
    expect(result.finalLevel).toBe(3);
    expect(result.steps[0].levelAfter).toBe(3);
  });

  it("reste au niveau max quand on part du niveau maximum", () => {
    const result = simulateProgression(table, 3, [project()]);
    expect(result.finalLevel).toBe(3);
    expect(result.steps[0].levelAfter).toBe(3);
  });

  it("propage l'erreur d'une note invalide", () => {
    expect(() =>
      simulateProgression(table, 0, [project({ grade: 126 })]),
    ).toThrow(RangeError);
  });

  it("refuse un niveau de départ hors barème", () => {
    expect(() => simulateProgression(table, 4, [])).toThrow(RangeError);
    expect(() => simulateProgression(table, -1, [])).toThrow(RangeError);
  });
});
