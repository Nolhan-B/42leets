import { describe, expect, it } from "vitest";
import {
  COALITION_BONUS_MULTIPLIER,
  MAX_GRADE,
  MIN_GRADE,
  projectExperience,
} from "./project-experience";

describe("projectExperience", () => {
  it("donne la difficulté entière pour une note de 100", () => {
    expect(projectExperience(462, 100, false)).toBeCloseTo(462);
  });

  it("applique difficulté × note / 100", () => {
    expect(projectExperience(1000, 80, false)).toBeCloseTo(800);
  });

  it("applique le bonus coalition de 4,2 %", () => {
    expect(projectExperience(1000, 100, true)).toBeCloseTo(1042);
    expect(COALITION_BONUS_MULTIPLIER).toBe(1.042);
  });

  it("n'applique pas le bonus quand il est désactivé", () => {
    expect(projectExperience(1000, 100, false)).toBeCloseTo(1000);
  });

  it("donne 0 XP pour une note de 0 (borne incluse)", () => {
    expect(projectExperience(1000, MIN_GRADE, true)).toBe(0);
  });

  it("donne 125 % de la difficulté pour une note de 125 (borne incluse)", () => {
    expect(projectExperience(1000, MAX_GRADE, false)).toBeCloseTo(1250);
  });

  it("donne 0 XP pour une difficulté de 0", () => {
    expect(projectExperience(0, 100, true)).toBe(0);
  });

  it("refuse une note négative", () => {
    expect(() => projectExperience(100, -1, false)).toThrow(RangeError);
  });

  it("refuse une note supérieure à 125", () => {
    expect(() => projectExperience(100, 125.01, false)).toThrow(RangeError);
  });

  it.each([NaN, Infinity])("refuse la note %s", (grade) => {
    expect(() => projectExperience(100, grade, false)).toThrow(RangeError);
  });

  it("refuse une difficulté négative", () => {
    expect(() => projectExperience(-1, 100, false)).toThrow(RangeError);
  });

  it.each([NaN, Infinity])("refuse la difficulté %s", (difficulty) => {
    expect(() => projectExperience(difficulty, 100, false)).toThrow(RangeError);
  });
});
