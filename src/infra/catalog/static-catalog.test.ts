import { describe, expect, it } from "vitest";
import { LevelTable } from "@/domain/xp/level-table";
import projectsData from "../../../data/projects_21.json";
import {
  getAverageDurations,
  getLevelThresholds,
  getXpProjects,
  getPiscineProjects,
  getPlannableProjects,
} from "./static-catalog";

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
    expect(getXpProjects()).toContainEqual({
      id: 1314,
      name: "Libft",
      difficulty: 462,
    });
  });

  it("ne contient pas deux fois le même identifiant de projet", () => {
    const ids = getXpProjects().map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("getAverageDurations", () => {
  it("ne contient que des durées strictement positives", () => {
    const durations = Object.values(getAverageDurations());
    expect(durations.length).toBeGreaterThan(0);
    expect(durations.every((d) => d > 0)).toBe(true);
  });

  it("donne la durée de Libft (id 1314)", () => {
    expect(getAverageDurations()[1314]).toBe(2333506);
  });

  it("exclut les examens, même avec une durée positive", () => {
    const examIds = projectsData.projects
      .filter((p) => p.exam && p.duration > 0)
      .map((p) => p.id);
    expect(examIds.length).toBeGreaterThan(0);
    const durations = getAverageDurations();
    expect(examIds.every((id) => !(id in durations))).toBe(true);
  });

  it("exclut les projets de durée nulle", () => {
    const zeroIds = projectsData.projects
      .filter((p) => p.duration <= 0)
      .map((p) => p.id);
    expect(zeroIds.length).toBeGreaterThan(0);
    const durations = getAverageDurations();
    expect(zeroIds.every((id) => !(id in durations))).toBe(true);
  });
});

describe("getPiscineProjects", () => {
  it("donne à chaque piscine la somme de l'XP de ses modules", () => {
    const django = getPiscineProjects().find((p) => p.id === 2189);
    expect(django).toEqual({
      id: 2189,
      name: "Piscine Django",
      difficulty: 9450,
    });
  });

  it("ne renvoie que des piscines à XP positive, absentes des projets à XP", () => {
    const xpIds = new Set(getXpProjects().map((p) => p.id));
    for (const piscine of getPiscineProjects()) {
      expect(piscine.difficulty).toBeGreaterThan(0);
      expect(xpIds.has(piscine.id)).toBe(false);
    }
  });
});

describe("getPlannableProjects", () => {
  it("réunit projets à XP et piscines, triés par nom, sans doublon", () => {
    const all = getPlannableProjects();
    expect(all).toHaveLength(
      getXpProjects().length + getPiscineProjects().length,
    );
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    const names = all.map((p) => p.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});
