import { describe, expect, it } from "vitest";
import { COMMON_CORE, COMMON_CORE_CHECKED_AT } from "./common-core";
import { getProjectNames } from "./static-catalog";

const allOptions = COMMON_CORE.flatMap((r) => r.steps.flatMap((s) => s.options));
const allIds = allOptions.flatMap((o) => o.projectIds);

describe("COMMON_CORE", () => {
  it("référence uniquement des ids présents dans le catalogue projects_21", () => {
    const known = getProjectNames();
    const missing = allIds.filter((id) => !(id in known));
    expect(missing).toEqual([]);
  });

  it("n'utilise aucun id en double entre les étapes", () => {
    const seen = new Set<number>();
    const duplicates = allIds.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
    expect(duplicates).toEqual([]);
  });

  it("contient les rangs 0 à 6 consécutifs", () => {
    expect(COMMON_CORE.map((r) => r.rank)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("donne au moins une étape à chaque rang", () => {
    for (const r of COMMON_CORE) expect(r.steps.length, `rang ${r.rank}`).toBeGreaterThan(0);
  });

  it("donne au moins une option à chaque étape", () => {
    for (const r of COMMON_CORE) {
      r.steps.forEach((s, i) => expect(s.options.length, `rang ${r.rank} étape ${i}`).toBeGreaterThan(0));
    }
  });

  it("donne au moins un id à chaque option", () => {
    for (const o of allOptions) expect(o.projectIds.length, o.name).toBeGreaterThan(0);
  });

  it("donne un nom non vide à chaque option", () => {
    for (const o of allOptions) expect(o.name.trim()).not.toBe("");
  });

  describe("COMMON_CORE_CHECKED_AT", () => {
    it("a le format AAAA-MM-JJ", () => {
      expect(COMMON_CORE_CHECKED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it("est une date calendaire valide", () => {
      const d = new Date(`${COMMON_CORE_CHECKED_AT}T00:00:00.000Z`);
      expect(Number.isNaN(d.getTime())).toBe(false);
      expect(d.toISOString().slice(0, 10)).toBe(COMMON_CORE_CHECKED_AT);
    });
  });
});
