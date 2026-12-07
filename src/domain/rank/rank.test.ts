import { describe, expect, it } from "vitest";
import { projectRank } from "./rank";

describe("projectRank", () => {
  it("donne le rang 1 quand personne n'a validé avant", () => {
    expect(projectRank(0, 200)).toEqual({ rank: 1, total: 200, topPercent: 0.5 });
  });

  it("donne rang = validations antérieures + 1", () => {
    expect(projectRank(9, 100)).toEqual({ rank: 10, total: 100, topPercent: 10 });
  });

  it("donne 100 % pour le dernier", () => {
    expect(projectRank(99, 100).topPercent).toBe(100);
  });

  it("ramène un total inférieur au rang au rang", () => {
    expect(projectRank(9, 5)).toEqual({ rank: 10, total: 10, topPercent: 100 });
  });

  it("gère un total à 0 (étudiant seul)", () => {
    expect(projectRank(0, 0)).toEqual({ rank: 1, total: 1, topPercent: 100 });
  });

  it.each([-1, 1.5, Number.NaN])("refuse validatedBefore = %s", (value) => {
    expect(() => projectRank(value, 10)).toThrow(RangeError);
  });

  it.each([-1, 2.5, Number.NaN])("refuse totalValidated = %s", (value) => {
    expect(() => projectRank(0, value)).toThrow(RangeError);
  });
});
