import { describe, expect, it } from "vitest";
import { LevelTable } from "@/domain/xp/level-table";
import { getLevelThresholds, getXpProjects } from "./static-catalog";

describe("static-catalog (données réelles)", () => {
  it("construit une LevelTable valide avec le barème réel", () => {
    const table = new LevelTable(getLevelThresholds());
    expect(table.maxLevel).toBeGreaterThan(1);
    expect(table.experienceFromLevel(1)).toBe(462);
  });

  it("ne contient que des projets de difficulté strictement positive", () => {
    const projects = getXpProjects();
    expect(projects.length).toBeGreaterThan(0);
    expect(projects.every((p) => p.difficulty > 0)).toBe(true);
  });

  it("trie les projets par nom", () => {
    const names = getXpProjects().map((p) => p.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    expect(names).toEqual(sorted);
  });

  it("contient Libft (id 1314, 462 XP)", () => {
    expect(getXpProjects()).toContainEqual({ id: 1314, name: "Libft", difficulty: 462 });
  });

  it("ne contient pas deux fois le même identifiant de projet", () => {
    const ids = getXpProjects().map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
