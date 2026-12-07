import { describe, expect, it } from "vitest";
import {
  CUSTOM_EXPERIENCE_MAX,
  CUSTOM_NAME_MAX_LENGTH,
  isValidCustomExperience,
  isValidCustomName,
} from "./custom-project";

describe("isValidCustomName", () => {
  it("accepte un nom normal", () => {
    expect(isValidCustomName("Stage")).toBe(true);
  });

  it("refuse un nom vide ou fait d'espaces", () => {
    expect(isValidCustomName("")).toBe(false);
    expect(isValidCustomName("   ")).toBe(false);
  });

  it("accepte la longueur maximale, espaces autour non comptés", () => {
    const name = "x".repeat(CUSTOM_NAME_MAX_LENGTH);
    expect(isValidCustomName(name)).toBe(true);
    expect(isValidCustomName(`  ${name}  `)).toBe(true);
  });

  it("refuse un nom trop long", () => {
    expect(isValidCustomName("x".repeat(CUSTOM_NAME_MAX_LENGTH + 1))).toBe(false);
  });
});

describe("isValidCustomExperience", () => {
  it("accepte les bornes 0 et max", () => {
    expect(isValidCustomExperience(0)).toBe(true);
    expect(isValidCustomExperience(CUSTOM_EXPERIENCE_MAX)).toBe(true);
  });

  it("accepte une XP décimale", () => {
    expect(isValidCustomExperience(1234.5)).toBe(true);
  });

  it.each([-1, CUSTOM_EXPERIENCE_MAX + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "refuse %s",
    (xp) => {
      expect(isValidCustomExperience(xp)).toBe(false);
    },
  );
});
