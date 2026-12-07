import { describe, expect, it } from "vitest";
import {
  EMPTY_PLAN,
  entryKey,
  parseStoredPlan,
  serializePlan,
  type StoredPlan,
} from "./plan-storage";

const valid = {
  kind: "catalog" as const,
  projectId: 1314,
  grade: 100,
  coalitionBonus: false,
};

const custom = {
  kind: "custom" as const,
  id: "c-1",
  name: "Stage",
  experience: 5000,
  grade: 100,
  coalitionBonus: false,
};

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
      expect(parseStoredPlan(raw)).toEqual({ startLevel: null, entries: [] });
    },
  );

  it("donne un plan vide pour un tableau", () => {
    expect(parseStoredPlan("[1,2]")).toEqual({ startLevel: null, entries: [] });
  });

  it.each([
    ["négatif", "-1"],
    ["chaîne", '"3"'],
    ["null", "null"],
    ["zéro (ancien défaut)", "0"],
  ])("lit un startLevel %s comme « niveau réel » (null)", (_nom, value) => {
    const raw = `{"startLevel":${value},"entries":[]}`;
    expect(parseStoredPlan(raw).startLevel).toBeNull();
  });

  it("donne un plan vide (niveau réel) sans contenu stocké", () => {
    expect(parseStoredPlan(null)).toEqual({ startLevel: null, entries: [] });
  });

  it("relit un plan sérialisé avec un niveau réel", () => {
    const plan = { startLevel: null, entries: [] };
    expect(parseStoredPlan(JSON.stringify(plan))).toEqual(plan);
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
      { kind: "catalog", projectId: 7, grade: 0, coalitionBonus: true },
    ]);
  });

  it("relit une entrée sans kind (première version) comme un projet du catalogue", () => {
    const raw = JSON.stringify({
      startLevel: 1,
      entries: [{ projectId: 1314, grade: 90, coalitionBonus: true }],
    });
    expect(parseStoredPlan(raw).entries).toEqual([
      { kind: "catalog", projectId: 1314, grade: 90, coalitionBonus: true },
    ]);
  });

  it("ignore une entrée au kind inconnu", () => {
    const raw = JSON.stringify({ startLevel: 0, entries: [{ ...valid, kind: "autre" }] });
    expect(parseStoredPlan(raw).entries).toEqual([]);
  });

  it("garde un projet perso valide", () => {
    const raw = JSON.stringify({ startLevel: 0, entries: [custom] });
    expect(parseStoredPlan(raw).entries).toEqual([custom]);
  });

  it("supprime les espaces autour du nom d'un projet perso", () => {
    const raw = JSON.stringify({ startLevel: 0, entries: [{ ...custom, name: "  Stage  " }] });
    expect(parseStoredPlan(raw).entries).toEqual([custom]);
  });

  it.each([
    ["id absent", { id: undefined }],
    ["id vide", { id: "" }],
    ["id non texte", { id: 1 }],
    ["nom vide", { name: "" }],
    ["nom fait d'espaces", { name: "   " }],
    ["nom trop long", { name: "x".repeat(61) }],
    ["nom non texte", { name: 42 }],
    ["XP négative", { experience: -1 }],
    ["XP trop grande", { experience: 100_001 }],
    ["XP non numérique", { experience: "5000" }],
    ["note hors bornes", { grade: 126 }],
    ["bonus non booléen", { coalitionBonus: 1 }],
  ])("ignore un projet perso invalide (%s)", (_cas, patch) => {
    const raw = JSON.stringify({ startLevel: 0, entries: [{ ...custom, ...patch }, valid] });
    expect(parseStoredPlan(raw).entries).toEqual([valid]);
  });

  it("garde l'ordre entre projets du catalogue et projets perso", () => {
    const raw = JSON.stringify({ startLevel: 0, entries: [custom, valid] });
    expect(parseStoredPlan(raw).entries.map(entryKey)).toEqual([
      "custom:c-1",
      "catalog:1314",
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
      entries: [
        valid,
        { kind: "catalog", projectId: 2, grade: 125, coalitionBonus: true },
        custom,
      ],
    };
    expect(parseStoredPlan(serializePlan(plan))).toEqual(plan);
  });

  it("restitue un plan vide après un aller-retour", () => {
    expect(parseStoredPlan(serializePlan(EMPTY_PLAN))).toEqual(EMPTY_PLAN);
  });
});

describe("entryKey", () => {
  it("distingue un projet du catalogue d'un projet perso", () => {
    expect(entryKey(valid)).toBe("catalog:1314");
    expect(entryKey(custom)).toBe("custom:c-1");
  });
});
