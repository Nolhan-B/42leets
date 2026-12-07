import { describe, expect, it } from "vitest";
import { mapEvaluation } from "./mappers";

describe("mapEvaluation", () => {
  it("mappe une évaluation complète", () => {
    expect(
      mapEvaluation({
        final_mark: 100,
        begin_at: "2026-12-01T10:00:00.000Z",
        filled_at: "2026-12-01T10:25:00.000Z",
        flag: { name: "Outstanding project" },
        corrector: { id: 1, login: "bob" },
        correcteds: [{ id: 2, login: "alice" }, { id: 3, login: "carl" }],
      }),
    ).toEqual({
      finalMark: 100,
      beginAt: "2026-12-01T10:00:00.000Z",
      flag: "Outstanding project",
      filledAt: "2026-12-01T10:25:00.000Z",
      corrector: "bob",
      correcteds: ["alice", "carl"],
    });
  });

  it("renvoie des valeurs neutres sur une réponse vide", () => {
    expect(mapEvaluation({})).toEqual({
      finalMark: null,
      beginAt: null,
      flag: null,
      filledAt: null,
      corrector: null,
      correcteds: [],
    });
  });

  it.each([null, undefined, "x", 42, []])("ne plante pas sur %j", (raw) => {
    expect(mapEvaluation(raw).correcteds).toEqual([]);
  });

  describe("filledAt", () => {
    it("lit filled_at", () => {
      expect(mapEvaluation({ filled_at: "2026-12-01T10:25:00.000Z" }).filledAt).toBe(
        "2026-12-01T10:25:00.000Z",
      );
    });

    it("vaut null quand filled_at est null ou n'est pas une chaîne", () => {
      expect(mapEvaluation({ filled_at: null }).filledAt).toBeNull();
      expect(mapEvaluation({ filled_at: 123 }).filledAt).toBeNull();
    });
  });

  describe("corrector", () => {
    it("lit le login de l'objet correcteur", () => {
      expect(mapEvaluation({ corrector: { login: "bob" } }).corrector).toBe("bob");
    });

    it("vaut null quand l'intra renvoie la chaîne « invisible »", () => {
      expect(mapEvaluation({ corrector: "invisible" }).corrector).toBeNull();
    });

    it("vaut null sans correcteur, avec null ou avec un objet sans login", () => {
      expect(mapEvaluation({}).corrector).toBeNull();
      expect(mapEvaluation({ corrector: null }).corrector).toBeNull();
      expect(mapEvaluation({ corrector: { id: 1 } }).corrector).toBeNull();
    });

    it("vaut null quand le login n'est pas une chaîne", () => {
      expect(mapEvaluation({ corrector: { login: 12 } }).corrector).toBeNull();
    });
  });

  describe("correcteds", () => {
    it("liste les logins des objets, dans l'ordre", () => {
      expect(
        mapEvaluation({ correcteds: [{ login: "b" }, { login: "a" }] }).correcteds,
      ).toEqual(["b", "a"]);
    });

    it("ignore les chaînes (masquées) et les entrées sans login", () => {
      expect(
        mapEvaluation({
          correcteds: ["invisible", { login: "a" }, null, { id: 3 }, 7, { login: null }],
        }).correcteds,
      ).toEqual(["a"]);
    });

    it("renvoie une liste vide quand correcteds n'est pas un tableau", () => {
      expect(mapEvaluation({ correcteds: "invisible" }).correcteds).toEqual([]);
      expect(mapEvaluation({ correcteds: { login: "a" } }).correcteds).toEqual([]);
    });
  });
});
