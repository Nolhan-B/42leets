import { describe, expect, it } from "vitest";
import projectsData from "../../../data/projects_21.json";
import { getRncpRules, getRncpTitles } from "./rncp-catalog";

const projectIds = new Set(projectsData.projects.map((p) => p.id));

describe("rncp-catalog (données réelles) : titres", () => {
  const titles = getRncpTitles();

  it("contient quatre titres", () => {
    expect(titles).toHaveLength(4);
  });

  it("contient deux titres RNCP 6 et deux titres RNCP 7", () => {
    expect(titles.filter((t) => t.kind === "rncp-6")).toHaveLength(2);
    expect(titles.filter((t) => t.kind === "rncp-7")).toHaveLength(2);
  });

  it("donne des identifiants uniques", () => {
    const ids = titles.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("donne des identifiants en slug ASCII préfixés par le type", () => {
    for (const t of titles) {
      expect(t.id).toMatch(/^rncp-[67]-[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(t.id.startsWith(t.kind)).toBe(true);
    }
  });

  it("n'a aucune exigence d'XP sur la Suite", () => {
    for (const t of titles) {
      expect(t.suite.requiredExperience).toBe(0);
      expect(t.suite.requiredProjects).toBeGreaterThan(0);
      expect(t.suite.projectIds.length).toBeGreaterThan(0);
    }
  });

  it("a au moins une option avec une exigence d'XP positive", () => {
    for (const t of titles) {
      expect(t.options.length).toBeGreaterThan(0);
      expect(t.options.every((o) => o.requiredExperience > 0)).toBe(true);
    }
  });

  it("référence uniquement des projets existants dans les options et la Suite", () => {
    const unknown = titles.flatMap((t) =>
      [...t.options, t.suite].flatMap((o) => o.projectIds.filter((id) => !projectIds.has(id))),
    );
    expect(unknown).toEqual([]);
  });
});

describe("rncp-catalog (données réelles) : règles", () => {
  const rules = getRncpRules();

  it("contient ft_transcendence (1337) dans les projets de tronc commun", () => {
    expect(rules.coreProjectIds).toContain(1337);
  });

  it("exige un nombre positif de projets de groupe", () => {
    expect(rules.requiredGroupProjects).toBeGreaterThan(0);
  });

  it("a un module final présent dans les modules de chaque piscine", () => {
    expect(rules.piscines.length).toBeGreaterThan(0);
    for (const p of rules.piscines) {
      expect(p.moduleIds).toContain(p.finalProjectId);
    }
  });

  // La liste des projets de groupe vient des sessions de projets de 42, pas du
  // catalogue d'XP : quelques ids (projets sans XP) n'y figurent pas.
  it("liste des projets de groupe sous forme d'ids entiers positifs et uniques", () => {
    expect(rules.groupProjectIds.every((id) => Number.isInteger(id) && id > 0)).toBe(true);
    expect(new Set(rules.groupProjectIds).size).toBe(rules.groupProjectIds.length);
  });

  it("référence uniquement des projets existants (tronc commun, piscines, expériences)", () => {
    const ids = [
      ...rules.coreProjectIds,
      ...rules.professionalExperienceIds,
      ...rules.piscines.flatMap((p) => [p.id, p.finalProjectId, ...p.moduleIds]),
    ];
    expect(ids.filter((id) => !projectIds.has(id))).toEqual([]);
  });

  it("a des identifiants de piscine uniques", () => {
    const ids = rules.piscines.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
