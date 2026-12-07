import { describe, expect, it } from "vitest";
import { bestAttempts, daysUntilBlackhole, type ProjectAttempt } from "./student";

function attempt(overrides: Partial<ProjectAttempt> & { projectId: number }): ProjectAttempt {
  return {
    name: `projet-${overrides.projectId}`,
    parentId: null,
    status: "finished",
    finalMark: 100,
    validated: true,
    markedAt: "2026-01-01T00:00:00.000Z",
    startedAt: null,
    retries: 0,
    ...overrides,
  };
}

describe("bestAttempts", () => {
  it("renvoie une liste vide pour aucune tentative", () => {
    expect(bestAttempts([])).toEqual([]);
  });

  it("garde la tentative validée même si une non validée est plus récente", () => {
    const validated = attempt({ projectId: 1, validated: true, markedAt: "2026-01-01T00:00:00Z" });
    const failed = attempt({ projectId: 1, validated: false, markedAt: "2026-06-01T00:00:00Z" });
    expect(bestAttempts([validated, failed])).toEqual([validated]);
    expect(bestAttempts([failed, validated])).toEqual([validated]);
  });

  it("garde la plus récente quand les deux sont validées", () => {
    const old = attempt({ projectId: 1, markedAt: "2026-01-01T00:00:00Z" });
    const recent = attempt({ projectId: 1, markedAt: "2026-03-01T00:00:00Z" });
    expect(bestAttempts([old, recent])).toEqual([recent]);
    expect(bestAttempts([recent, old])).toEqual([recent]);
  });

  it("garde la plus récente quand aucune n'est validée", () => {
    const old = attempt({ projectId: 1, validated: false, markedAt: "2026-01-01T00:00:00Z" });
    const recent = attempt({ projectId: 1, validated: false, markedAt: "2026-03-01T00:00:00Z" });
    expect(bestAttempts([old, recent])).toEqual([recent]);
  });

  it("préfère une tentative datée à une tentative jamais corrigée (markedAt null)", () => {
    const never = attempt({ projectId: 1, markedAt: null });
    const dated = attempt({ projectId: 1, markedAt: "2026-03-01T00:00:00Z" });
    expect(bestAttempts([never, dated])).toEqual([dated]);
    expect(bestAttempts([dated, never])).toEqual([dated]);
  });

  it("traite une date illisible comme la plus ancienne", () => {
    const broken = attempt({ projectId: 1, markedAt: "pas une date" });
    const dated = attempt({ projectId: 1, markedAt: "2026-03-01T00:00:00Z" });
    expect(bestAttempts([broken, dated])).toEqual([dated]);
    expect(bestAttempts([dated, broken])).toEqual([dated]);
  });

  it("garde la première tentative à égalité parfaite", () => {
    const first = attempt({ projectId: 1, finalMark: 80 });
    const second = attempt({ projectId: 1, finalMark: 90 });
    expect(bestAttempts([first, second])).toEqual([first]);
  });

  it("conserve l'ordre de première apparition des projets distincts", () => {
    const a = attempt({ projectId: 3 });
    const b = attempt({ projectId: 1 });
    const c = attempt({ projectId: 2 });
    const bBetter = attempt({ projectId: 1, markedAt: "2026-09-01T00:00:00Z", finalMark: 120 });
    expect(bestAttempts([a, b, c, bBetter]).map((p) => p.projectId)).toEqual([3, 1, 2]);
    expect(bestAttempts([a, b, c, bBetter])[1]).toEqual(bBetter);
  });

  it("ne modifie pas la liste d'entrée", () => {
    const input = [attempt({ projectId: 1 }), attempt({ projectId: 1, markedAt: "2027-01-01T00:00:00Z" })];
    const copy = structuredClone(input);
    bestAttempts(input);
    expect(input).toEqual(copy);
  });
});

describe("daysUntilBlackhole", () => {
  const now = new Date("2026-12-07T12:00:00Z");

  it("renvoie null sans blackhole", () => {
    expect(daysUntilBlackhole({ blackholedAt: null }, now)).toBeNull();
  });

  it("renvoie null pour une date illisible", () => {
    expect(daysUntilBlackhole({ blackholedAt: "demain" }, now)).toBeNull();
  });

  it("compte les jours entiers restants", () => {
    expect(daysUntilBlackhole({ blackholedAt: "2026-12-17T12:00:00Z" }, now)).toBe(10);
  });

  it("arrondit au jour inférieur", () => {
    expect(daysUntilBlackhole({ blackholedAt: "2026-12-17T11:59:59Z" }, now)).toBe(9);
    expect(daysUntilBlackhole({ blackholedAt: "2026-12-07T23:00:00Z" }, now)).toBe(0);
  });

  it("renvoie 0 à l'instant exact du blackhole", () => {
    expect(daysUntilBlackhole({ blackholedAt: now.toISOString() }, now)).toBe(0);
  });

  it("renvoie un nombre négatif quand le blackhole est passé", () => {
    expect(daysUntilBlackhole({ blackholedAt: "2026-12-04T12:00:00Z" }, now)).toBe(-3);
  });

  it("arrondit vers le bas (donc -1) pour un blackhole passé depuis quelques heures", () => {
    expect(daysUntilBlackhole({ blackholedAt: "2026-12-07T06:00:00Z" }, now)).toBe(-1);
  });
});
