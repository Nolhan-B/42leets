import { describe, expect, it } from "vitest";
import {
  BLACKHOLE_EXPONENT,
  BLACKHOLE_MAX_XP,
  BLACKHOLE_REFERENCE_XP,
  BLACKHOLE_SCALE_DAYS,
  blackholeDaysGained,
} from "./blackhole";

const curve = (xp: number) => BLACKHOLE_SCALE_DAYS * (xp / BLACKHOLE_REFERENCE_XP) ** BLACKHOLE_EXPONENT;

describe("blackholeDaysGained", () => {
  describe("valeurs connues", () => {
    it("donne environ 28 jours de 10 834 à 13 834 XP (exemple de la source)", () => {
      expect(blackholeDaysGained(10_834, 13_834)).toBeCloseTo(28, 0);
    });

    it("applique la formule 483 × (xp / 49 980)^0,45 entre l'avant et l'après", () => {
      expect(blackholeDaysGained(1_000, 5_000)).toBeCloseTo(curve(5_000) - curve(1_000), 10);
    });

    it("donne la valeur de la courbe quand on part de 0 XP", () => {
      expect(blackholeDaysGained(0, 49_980)).toBeCloseTo(483, 10);
    });
  });

  describe("pas de gain", () => {
    it("vaut 0 quand toXp est égal à fromXp", () => {
      expect(blackholeDaysGained(20_000, 20_000)).toBe(0);
    });

    it("vaut 0 quand toXp est inférieur à fromXp", () => {
      expect(blackholeDaysGained(20_000, 10_000)).toBe(0);
    });
  });

  describe("plafond", () => {
    it("ne donne aucun jour au-delà du plafond", () => {
      expect(blackholeDaysGained(BLACKHOLE_MAX_XP, BLACKHOLE_MAX_XP + 50_000)).toBe(0);
      expect(blackholeDaysGained(90_000, 200_000)).toBe(0);
    });

    it("ne compte que la part sous le plafond quand l'intervalle est à cheval", () => {
      const straddle = blackholeDaysGained(BLACKHOLE_MAX_XP - 1_000, BLACKHOLE_MAX_XP + 10_000);
      expect(straddle).toBeCloseTo(blackholeDaysGained(BLACKHOLE_MAX_XP - 1_000, BLACKHOLE_MAX_XP), 10);
      expect(straddle).toBeGreaterThan(0);
    });

    it("vaut le plafond de la courbe depuis 0 XP pour une XP très grande", () => {
      expect(blackholeDaysGained(0, 1e9)).toBeCloseTo(curve(BLACKHOLE_MAX_XP), 10);
    });
  });

  describe("XP négative", () => {
    it("borne fromXp négatif à 0", () => {
      expect(blackholeDaysGained(-5_000, 10_000)).toBeCloseTo(blackholeDaysGained(0, 10_000), 10);
    });

    it("vaut 0 quand les deux valeurs sont négatives", () => {
      expect(blackholeDaysGained(-100, -10)).toBe(0);
    });

    it("vaut 0 quand toXp est négatif", () => {
      expect(blackholeDaysGained(0, -10)).toBe(0);
    });
  });

  describe("valeurs invalides", () => {
    it.each([
      ["fromXp NaN", Number.NaN, 100],
      ["toXp NaN", 100, Number.NaN],
      ["fromXp Infinity", Number.POSITIVE_INFINITY, 100],
      ["toXp Infinity", 100, Number.POSITIVE_INFINITY],
      ["toXp -Infinity", 100, Number.NEGATIVE_INFINITY],
    ])("lève une RangeError pour %s", (_nom, from, to) => {
      expect(() => blackholeDaysGained(from, to)).toThrow(RangeError);
    });
  });

  describe("monotonie", () => {
    it("augmente quand toXp augmente (fromXp fixe)", () => {
      const xs = [10_000, 20_000, 40_000, 70_000];
      const gains = xs.map((x) => blackholeDaysGained(5_000, x));
      expect(gains).toEqual([...gains].sort((a, b) => a - b));
      expect(new Set(gains).size).toBe(gains.length);
    });

    it("diminue quand fromXp augmente (toXp fixe)", () => {
      expect(blackholeDaysGained(5_000, 30_000)).toBeGreaterThan(blackholeDaysGained(15_000, 30_000));
    });

    it("rapporte moins de jours par XP quand on est plus haut (rendements décroissants)", () => {
      expect(blackholeDaysGained(1_000, 4_000)).toBeGreaterThan(blackholeDaysGained(40_000, 43_000));
    });

    it("est additive sur des intervalles contigus", () => {
      expect(blackholeDaysGained(1_000, 8_000) + blackholeDaysGained(8_000, 20_000)).toBeCloseTo(
        blackholeDaysGained(1_000, 20_000),
        10,
      );
    });
  });
});
