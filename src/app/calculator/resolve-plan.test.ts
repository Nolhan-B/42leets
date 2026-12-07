import { describe, expect, it } from "vitest";
import type { CatalogProject } from "@/infra/catalog/static-catalog";
import type { StoredPlan } from "@/infra/plan-storage";
import { resolvePlan } from "./resolve-plan";

const catalog = new Map<number, CatalogProject>([
  [1314, { id: 1314, name: "Libft", difficulty: 462 }],
  [1315, { id: 1315, name: "miniRT", difficulty: 5775 }],
]);

function planOf(entries: StoredPlan["entries"]): StoredPlan {
  return { startLevel: 0, entries };
}

describe("resolvePlan", () => {
  it("résout une entrée du catalogue avec son nom et sa difficulté", () => {
    const entry = { kind: "catalog", projectId: 1314, grade: 90, coalitionBonus: true } as const;
    expect(resolvePlan(planOf([entry]), catalog)).toEqual([
      {
        entry,
        planned: { key: "catalog:1314", name: "Libft", difficulty: 462, grade: 90, coalitionBonus: true },
      },
    ]);
  });

  it("utilise l'expérience d'une entrée perso comme difficulté", () => {
    const entry = {
      kind: "custom",
      id: "abc",
      name: "Mon projet",
      experience: 1234,
      grade: 100,
      coalitionBonus: false,
    } as const;
    expect(resolvePlan(planOf([entry]), catalog)).toEqual([
      {
        entry,
        planned: { key: "custom:abc", name: "Mon projet", difficulty: 1234, grade: 100, coalitionBonus: false },
      },
    ]);
  });

  it("ignore une entrée dont le projet n'existe plus dans le catalogue", () => {
    const entries = [
      { kind: "catalog", projectId: 9999, grade: 100, coalitionBonus: false },
      { kind: "catalog", projectId: 1314, grade: 100, coalitionBonus: false },
    ] as const;
    const result = resolvePlan(planOf([...entries]), catalog);
    expect(result.map((r) => r.planned.key)).toEqual(["catalog:1314"]);
  });

  it("conserve l'ordre du plan en mélangeant catalogue et perso", () => {
    const entries = [
      { kind: "catalog", projectId: 1315, grade: 100, coalitionBonus: false },
      { kind: "custom", id: "x", name: "Perso", experience: 10, grade: 100, coalitionBonus: false },
      { kind: "catalog", projectId: 1314, grade: 100, coalitionBonus: false },
    ] as const;
    const result = resolvePlan(planOf([...entries]), catalog);
    expect(result.map((r) => r.planned.key)).toEqual(["catalog:1315", "custom:x", "catalog:1314"]);
  });

  it("renvoie une liste vide pour un plan vide", () => {
    expect(resolvePlan(planOf([]), catalog)).toEqual([]);
  });

  it("renvoie une liste vide quand le catalogue est vide", () => {
    const entry = { kind: "catalog", projectId: 1314, grade: 100, coalitionBonus: false } as const;
    expect(resolvePlan(planOf([entry]), new Map())).toEqual([]);
  });
});
