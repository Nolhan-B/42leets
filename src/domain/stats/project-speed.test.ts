import { describe, expect, it } from "vitest";
import type { ProjectAttempt } from "../student/student";
import { projectSpeeds } from "./project-speed";

const DAY = 86_400;

function attempt(overrides: Partial<ProjectAttempt> = {}): ProjectAttempt {
  return {
    projectId: 1,
    name: "Libft",
    parentId: null,
    status: "finished",
    finalMark: 100,
    validated: true,
    markedAt: "2026-01-11T00:00:00.000Z",
    startedAt: "2026-01-01T00:00:00.000Z",
    retries: 0,
    ...overrides,
  };
}

const averages = (entries: [number, number][] = [[1, 10 * DAY]]) => new Map(entries);

describe("projectSpeeds", () => {
  it("renvoie un rapport vide sans projet", () => {
    expect(projectSpeeds([], averages())).toEqual({
      speeds: [],
      retried: [],
      medianRatio: null,
      fasterCount: 0,
    });
  });

  it("calcule jours, moyenne et ratio d'un projet validé", () => {
    const report = projectSpeeds([attempt()], averages([[1, 20 * DAY]]));
    expect(report.speeds).toEqual([
      {
        projectId: 1,
        name: "Libft",
        markedAt: "2026-01-11T00:00:00.000Z",
        days: 10,
        averageDays: 20,
        ratio: 0.5,
      },
    ]);
  });

  it("ignore les projets non validés", () => {
    expect(projectSpeeds([attempt({ validated: false })], averages()).speeds).toEqual([]);
  });

  it("ignore un projet non validé même repassé", () => {
    const report = projectSpeeds([attempt({ validated: false, retries: 2 })], averages());
    expect(report.retried).toEqual([]);
  });

  it("ignore un projet absent du catalogue", () => {
    expect(projectSpeeds([attempt({ projectId: 99 })], averages()).speeds).toEqual([]);
  });

  it.each([0, -DAY, Number.NaN])("ignore une moyenne invalide : %s", (average) => {
    const report = projectSpeeds([attempt({ retries: 0 }), attempt({ retries: 1 })], averages([[1, average]]));
    expect(report.speeds).toEqual([]);
    expect(report.retried).toEqual([]);
  });

  it("range les projets repassés dans retried sans les comparer", () => {
    const report = projectSpeeds([attempt({ retries: 2 })], averages());
    expect(report.speeds).toEqual([]);
    expect(report.retried).toEqual([{ projectId: 1, name: "Libft", retries: 2 }]);
    expect(report.medianRatio).toBeNull();
  });

  it("trie retried par nombre de repasses décroissant puis par nom", () => {
    const report = projectSpeeds(
      [
        attempt({ projectId: 1, name: "B", retries: 1 }),
        attempt({ projectId: 2, name: "C", retries: 3 }),
        attempt({ projectId: 3, name: "A", retries: 1 }),
      ],
      averages([[1, DAY], [2, DAY], [3, DAY]]),
    );
    expect(report.retried.map((r) => r.name)).toEqual(["C", "A", "B"]);
  });

  it("range un projet repassé dans retried même sans dates", () => {
    const report = projectSpeeds([attempt({ retries: 1, startedAt: null, markedAt: null })], averages());
    expect(report.retried).toHaveLength(1);
  });

  it.each([
    ["startedAt manquant", { startedAt: null }],
    ["markedAt manquant", { markedAt: null }],
    ["startedAt illisible", { startedAt: "pas une date" }],
    ["markedAt illisible", { markedAt: "pas une date" }],
    ["fin avant début", { markedAt: "2025-12-31T00:00:00.000Z" }],
  ] as const)("exclut le projet : %s", (_label, overrides) => {
    expect(projectSpeeds([attempt(overrides)], averages()).speeds).toEqual([]);
  });

  it("accepte une validation immédiate (fin = début, 0 jour)", () => {
    const report = projectSpeeds(
      [attempt({ markedAt: "2026-01-01T00:00:00.000Z" })],
      averages(),
    );
    expect(report.speeds[0]).toMatchObject({ days: 0, ratio: 0 });
    expect(report.fasterCount).toBe(1);
  });

  it("trie speeds par date de validation décroissante", () => {
    const report = projectSpeeds(
      [
        attempt({ projectId: 1, name: "A", markedAt: "2026-01-11T00:00:00.000Z" }),
        attempt({ projectId: 2, name: "B", markedAt: "2026-03-11T00:00:00.000Z" }),
        attempt({ projectId: 3, name: "C", markedAt: "2026-02-11T00:00:00.000Z" }),
      ],
      averages([[1, DAY], [2, DAY], [3, DAY]]),
    );
    expect(report.speeds.map((s) => s.name)).toEqual(["B", "C", "A"]);
  });

  it("calcule la médiane d'un nombre impair de ratios", () => {
    // ratios : 0.5, 1, 2
    const report = projectSpeeds(
      [
        attempt({ projectId: 1, markedAt: "2026-01-06T00:00:00.000Z" }),
        attempt({ projectId: 2, markedAt: "2026-01-11T00:00:00.000Z" }),
        attempt({ projectId: 3, markedAt: "2026-01-21T00:00:00.000Z" }),
      ],
      averages([[1, 10 * DAY], [2, 10 * DAY], [3, 10 * DAY]]),
    );
    expect(report.medianRatio).toBe(1);
  });

  it("calcule la médiane d'un nombre pair de ratios (moyenne des deux centraux)", () => {
    // ratios : 0.5, 1, 2, 3 -> (1 + 2) / 2
    const report = projectSpeeds(
      [
        attempt({ projectId: 1, markedAt: "2026-01-06T00:00:00.000Z" }),
        attempt({ projectId: 2, markedAt: "2026-01-11T00:00:00.000Z" }),
        attempt({ projectId: 3, markedAt: "2026-01-21T00:00:00.000Z" }),
        attempt({ projectId: 4, markedAt: "2026-01-31T00:00:00.000Z" }),
      ],
      averages([[1, 10 * DAY], [2, 10 * DAY], [3, 10 * DAY], [4, 10 * DAY]]),
    );
    expect(report.medianRatio).toBe(1.5);
  });

  it("ne modifie pas l'ordre des projets reçus", () => {
    const input = [
      attempt({ projectId: 1, markedAt: "2026-01-06T00:00:00.000Z" }),
      attempt({ projectId: 2, markedAt: "2026-01-21T00:00:00.000Z" }),
    ];
    const copy = structuredClone(input);
    projectSpeeds(input, averages([[1, DAY], [2, DAY]]));
    expect(input).toEqual(copy);
  });

  it("compte fasterCount avec un ratio strictement inférieur à 1", () => {
    const report = projectSpeeds(
      [
        attempt({ projectId: 1, markedAt: "2026-01-06T00:00:00.000Z" }), // 0.5
        attempt({ projectId: 2, markedAt: "2026-01-11T00:00:00.000Z" }), // 1
        attempt({ projectId: 3, markedAt: "2026-01-21T00:00:00.000Z" }), // 2
      ],
      averages([[1, 10 * DAY], [2, 10 * DAY], [3, 10 * DAY]]),
    );
    expect(report.fasterCount).toBe(1);
  });
});
