import { describe, expect, it } from "vitest";
import {
  EMPTY_PLAN,
  parseStoredPlan,
  serializePlan,
  type StoredPlan,
} from "./plan-storage";

const valid = { projectId: 1314, grade: 100, coalitionBonus: false };

describe("parseStoredPlan", () => {
  it("donne un plan vide pour null", () => {
    expect(parseStoredPlan(null)).toEqual(EMPTY_PLAN);
  });

  it("donne un plan vide pour un JSON invalide", () => {
    expect(parseStoredPlan("{pas du json")).toEqual(EMPTY_PLAN);
    expect(parseStoredPlan("")).toEqual(EMPTY_PLAN);
  });

  it.each(["42", '"texte"', "null", "true"])(
    "donne un plan vide pour le JSON non objet %s",
    (raw) => {
      expect(parseStoredPlan(raw)).toEqual({ startLevel: 0, entries: [] });
    },
  );

  it("donne un plan vide pour un tableau", () => {
    expect(parseStoredPlan("[1,2]")).toEqual({ startLevel: 0, entries: [] });
  });

  it.each([
    ["négatif", "-1"],
    ["chaîne", '"3"'],
    ["null", "null"],
  ])("remplace un startLevel %s par 0", (_nom, value) => {
    const raw = `{"startLevel":${value},"entries":[]}`;
    expect(parseStoredPlan(raw).startLevel).toBe(0);
  });

  it("conserve un startLevel valide, décimal compris", () => {
    expect(parseStoredPlan('{"startLevel":4.56,"entries":[]}').startLevel).toBe(4.56);
  });

  it("donne une liste vide quand entries est absent", () => {
    expect(parseStoredPlan('{"startLevel":2}')).toEqual({ startLevel: 2, entries: [] });
  });

  it("donne une liste vide quand entries n'est pas un tableau", () => {
    expect(parseStoredPlan('{"startLevel":2,"entries":{"a":1}}').entries).toEqual([]);
  });

  it("ignore les entrées invalides et garde les valides", () => {
    const raw = JSON.stringify({
      startLevel: 1,
      entries: [
        valid,
        { ...valid, projectId: 1.5 },
        { ...valid, projectId: "12" },
        { ...valid, grade: 126 },
        { ...valid, grade: -1 },
        { ...valid, grade: "100" },
        { ...valid, coalitionBonus: "true" },
        { projectId: 5, grade: 80 },
        null,
        42,
        { ...valid, projectId: 7, grade: 0, coalitionBonus: true },
      ],
    });
    expect(parseStoredPlan(raw).entries).toEqual([
      valid,
      { projectId: 7, grade: 0, coalitionBonus: true },
    ]);
  });

  it("accepte les notes aux bornes 0 et 125", () => {
    const raw = JSON.stringify({
      startLevel: 0,
      entries: [{ ...valid, grade: 0 }, { ...valid, grade: 125 }],
    });
    expect(parseStoredPlan(raw).entries).toHaveLength(2);
  });
});

describe("serializePlan", () => {
  it("restitue le même plan après un aller-retour", () => {
    const plan: StoredPlan = {
      startLevel: 3.42,
      entries: [valid, { projectId: 2, grade: 125, coalitionBonus: true }],
    };
    expect(parseStoredPlan(serializePlan(plan))).toEqual(plan);
  });

  it("restitue un plan vide après un aller-retour", () => {
    expect(parseStoredPlan(serializePlan(EMPTY_PLAN))).toEqual(EMPTY_PLAN);
  });
});
