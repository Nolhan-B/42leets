import { describe, expect, it } from "vitest";
import { analyzeCorrections, TOP_PEERS } from "./corrections";
import type { Evaluation } from "./evaluations";

const ME = "jdupont";

function evaluation(overrides: Partial<Evaluation> = {}): Evaluation {
  return {
    finalMark: 100,
    beginAt: null,
    flag: "Ok",
    filledAt: null,
    corrector: null,
    correcteds: [],
    ...overrides,
  };
}

const received = (corrector: string | null, overrides: Partial<Evaluation> = {}) =>
  evaluation({ corrector, ...overrides });
const given = (...correcteds: string[]) => evaluation({ correcteds });

/** Correction faite durant `minutes` minutes. */
function lasting(minutes: number): Evaluation {
  const begin = Date.parse("2026-12-01T10:00:00.000Z");
  return evaluation({
    beginAt: new Date(begin).toISOString(),
    filledAt: new Date(begin + minutes * 60_000).toISOString(),
  });
}

const median = (list: Evaluation[]) =>
  analyzeCorrections(list, [], ME).medianDurationMinutes;

describe("analyzeCorrections", () => {
  it("renvoie un rapport vide sans échantillon", () => {
    expect(analyzeCorrections([], [], ME)).toEqual({
      averageMarkReceived: null,
      outstandingReceived: 0,
      receivedSample: 0,
      topCorrectors: [],
      topCorrected: [],
      mutual: [],
      medianDurationMinutes: null,
    });
  });

  describe("notes reçues", () => {
    it("calcule la moyenne des notes reçues", () => {
      const report = analyzeCorrections(
        [],
        [received("a", { finalMark: 100 }), received("b", { finalMark: 80 })],
        ME,
      );
      expect(report.averageMarkReceived).toBe(90);
    });

    it("ignore les évaluations sans note dans la moyenne", () => {
      const report = analyzeCorrections(
        [],
        [received("a", { finalMark: 100 }), received("b", { finalMark: null })],
        ME,
      );
      expect(report.averageMarkReceived).toBe(100);
    });

    it("renvoie null quand aucune note n'est disponible", () => {
      const report = analyzeCorrections([], [received("a", { finalMark: null })], ME);
      expect(report.averageMarkReceived).toBeNull();
    });

    it("compte une note de 0 dans la moyenne", () => {
      const report = analyzeCorrections(
        [],
        [received("a", { finalMark: 0 }), received("b", { finalMark: 100 })],
        ME,
      );
      expect(report.averageMarkReceived).toBe(50);
    });

    it("compte la taille de l'échantillon reçu, notes absentes comprises", () => {
      const report = analyzeCorrections(
        [],
        [received("a"), received("b", { finalMark: null })],
        ME,
      );
      expect(report.receivedSample).toBe(2);
    });
  });

  describe("outstanding reçus", () => {
    it("compte uniquement les évaluations flaguées Outstanding project", () => {
      const report = analyzeCorrections(
        [],
        [
          received("a", { flag: "Outstanding project" }),
          received("b", { flag: "Ok" }),
          received("c", { flag: null }),
          received("d", { flag: "Outstanding project" }),
        ],
        ME,
      );
      expect(report.outstandingReceived).toBe(2);
    });

    it("ne compte pas les outstanding donnés", () => {
      const report = analyzeCorrections(
        [evaluation({ flag: "Outstanding project", correcteds: ["x"] })],
        [],
        ME,
      );
      expect(report.outstandingReceived).toBe(0);
    });
  });

  describe("top correcteurs", () => {
    it("trie les correcteurs par nombre de corrections décroissant", () => {
      const report = analyzeCorrections(
        [],
        [received("a"), received("b"), received("b"), received("c"), received("c"), received("c")],
        ME,
      );
      expect(report.topCorrectors).toEqual([
        { login: "c", count: 3 },
        { login: "b", count: 2 },
        { login: "a", count: 1 },
      ]);
    });

    it("départage les égalités par ordre alphabétique", () => {
      const report = analyzeCorrections([], [received("zoe"), received("alice"), received("bob")], ME);
      expect(report.topCorrectors.map((p) => p.login)).toEqual(["alice", "bob", "zoe"]);
    });

    it("se limite aux 5 premiers", () => {
      const logins = ["a", "b", "c", "d", "e", "f", "g"];
      const report = analyzeCorrections([], logins.map((l) => received(l)), ME);
      expect(TOP_PEERS).toBe(5);
      expect(report.topCorrectors.map((p) => p.login)).toEqual(["a", "b", "c", "d", "e"]);
    });

    it("garde les plus fréquents même s'ils sont alphabétiquement tardifs", () => {
      const logins = ["a", "b", "c", "d", "e", "z"];
      const report = analyzeCorrections(
        [],
        [...logins, "z"].map((l) => received(l)),
        ME,
      );
      expect(report.topCorrectors[0]).toEqual({ login: "z", count: 2 });
      expect(report.topCorrectors).toHaveLength(5);
    });

    it("s'exclut lui-même", () => {
      const report = analyzeCorrections([], [received(ME), received(ME), received("a")], ME);
      expect(report.topCorrectors).toEqual([{ login: "a", count: 1 }]);
    });

    it("ignore les correcteurs masqués (null)", () => {
      const report = analyzeCorrections([], [received(null), received("a")], ME);
      expect(report.topCorrectors).toEqual([{ login: "a", count: 1 }]);
    });
  });

  describe("top corrigés", () => {
    it("trie par nombre puis par ordre alphabétique", () => {
      const report = analyzeCorrections(
        [given("zoe"), given("bob"), given("alice"), given("bob")],
        [],
        ME,
      );
      expect(report.topCorrected).toEqual([
        { login: "bob", count: 2 },
        { login: "alice", count: 1 },
        { login: "zoe", count: 1 },
      ]);
    });

    it("compte une correction de groupe une fois pour chaque membre", () => {
      const report = analyzeCorrections([given("a", "b", "c"), given("a")], [], ME);
      expect(report.topCorrected).toEqual([
        { login: "a", count: 2 },
        { login: "b", count: 1 },
        { login: "c", count: 1 },
      ]);
    });

    it("s'exclut lui-même", () => {
      const report = analyzeCorrections([given(ME, "a")], [], ME);
      expect(report.topCorrected).toEqual([{ login: "a", count: 1 }]);
    });

    it("se limite aux 5 premiers", () => {
      const report = analyzeCorrections([given("a", "b", "c", "d", "e", "f")], [], ME);
      expect(report.topCorrected).toHaveLength(5);
      expect(report.topCorrected.map((p) => p.login)).toEqual(["a", "b", "c", "d", "e"]);
    });

    it("ne tient pas compte du champ corrector des évaluations données", () => {
      const report = analyzeCorrections([evaluation({ corrector: "a", correcteds: [] })], [], ME);
      expect(report.topCorrected).toEqual([]);
    });
  });

  describe("réciprocité", () => {
    it("liste les logins présents dans les deux sens, triés", () => {
      const report = analyzeCorrections(
        [given("zoe", "alice", "solo-corrige")],
        [received("alice"), received("zoe"), received("solo-correcteur")],
        ME,
      );
      expect(report.mutual).toEqual(["alice", "zoe"]);
    });

    it("est vide sans pair commun", () => {
      const report = analyzeCorrections([given("a")], [received("b")], ME);
      expect(report.mutual).toEqual([]);
    });

    it("n'inclut pas l'étudiant lui-même", () => {
      const report = analyzeCorrections([given(ME)], [received(ME)], ME);
      expect(report.mutual).toEqual([]);
    });

    it("n'est pas tronquée par la limite du top 5", () => {
      const logins = ["a", "b", "c", "d", "e", "f", "g"];
      const report = analyzeCorrections([given(...logins)], logins.map((l) => received(l)), ME);
      expect(report.mutual).toEqual(logins);
    });
  });

  describe("durée médiane", () => {
    it("renvoie null sans correction exploitable", () => {
      expect(median([evaluation()])).toBeNull();
    });

    it("prend la valeur centrale pour un nombre impair", () => {
      expect(median([lasting(30), lasting(10), lasting(20)])).toBe(20);
    });

    it("fait la moyenne des deux valeurs centrales pour un nombre pair", () => {
      expect(median([lasting(10), lasting(40), lasting(20), lasting(30)])).toBe(25);
    });

    it("renvoie la durée unique d'une seule correction", () => {
      expect(median([lasting(17)])).toBe(17);
    });

    it("exclut les évaluations sans filledAt", () => {
      const list = [lasting(10), evaluation({ beginAt: "2026-12-01T10:00:00.000Z", filledAt: null })];
      expect(median(list)).toBe(10);
    });

    it("exclut les évaluations sans beginAt", () => {
      const list = [lasting(10), evaluation({ beginAt: null, filledAt: "2026-12-01T10:30:00.000Z" })];
      expect(median(list)).toBe(10);
    });

    it("exclut les dates invalides", () => {
      const list = [
        lasting(10),
        evaluation({ beginAt: "pas une date", filledAt: "2026-12-01T10:30:00.000Z" }),
        evaluation({ beginAt: "2026-12-01T10:00:00.000Z", filledAt: "nope" }),
      ];
      expect(median(list)).toBe(10);
    });

    it("exclut une durée nulle", () => {
      expect(median([lasting(0), lasting(10)])).toBe(10);
    });

    it("exclut une durée négative (fiche remplie avant le créneau)", () => {
      expect(median([lasting(-5), lasting(10)])).toBe(10);
    });

    it("garde une durée d'exactement 4 h", () => {
      expect(median([lasting(240)])).toBe(240);
    });

    it("exclut une durée au-delà de 4 h", () => {
      expect(median([lasting(241), lasting(10)])).toBe(10);
    });

    it("renvoie null quand toutes les durées sont exclues", () => {
      expect(median([lasting(0), lasting(500)])).toBeNull();
    });

    it("garde les durées fractionnaires", () => {
      const e = evaluation({
        beginAt: "2026-12-01T10:00:00.000Z",
        filledAt: "2026-12-01T10:00:30.000Z",
      });
      expect(median([e])).toBe(0.5);
    });

    it("ne calcule la durée que sur les corrections données", () => {
      const report = analyzeCorrections([], [received("a", lasting(10))], ME);
      expect(report.medianDurationMinutes).toBeNull();
    });
  });

  it("ne modifie pas les tableaux fournis", () => {
    const g = [given("b"), given("a")];
    const r = [received("b"), received("a")];
    analyzeCorrections(g, r, ME);
    expect(g.map((e) => e.correcteds[0])).toEqual(["b", "a"]);
    expect(r.map((e) => e.corrector)).toEqual(["b", "a"]);
  });
});
