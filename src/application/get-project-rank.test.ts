import { describe, expect, it } from "vitest";
import { MemoryCache } from "@/infra/cache/memory-cache";
import type { ProjectAttempt } from "@/domain/student/student";
import { FakeGateway, makeStudent } from "./fake-gateway";
import { getProjectRank, ProjectNotValidatedError, TOTAL_TTL_SECONDS } from "./get-project-rank";
import type { ValidationCountFilter } from "./ports";

const MARKED_AT = "2026-03-01T10:00:00.000Z";

function attempt(overrides: Partial<ProjectAttempt> = {}): ProjectAttempt {
  return {
    projectId: 1314,
    name: "Libft",
    parentId: null,
    status: "finished",
    finalMark: 100,
    validated: true,
    markedAt: MARKED_AT,
    ...overrides,
  };
}

/** Monde : 10 avant / 500 au total. Campus 12 : 2 avant / 40 au total. */
function answer(_projectId: number, filter: ValidationCountFilter): number {
  if (filter.campusId === undefined) return filter.before ? 10 : 500;
  return filter.before ? 2 : 40;
}

function setup(projects: ProjectAttempt[] = [attempt()], campus: { id: number; name: string } | null = { id: 12, name: "Lyon" }) {
  const clock = { now: 0 };
  const cache = new MemoryCache(() => clock.now);
  const student = makeStudent({ projects, campus });
  const gateway = new FakeGateway(student);
  gateway.validations = answer;
  return { clock, cache, gateway, student };
}

describe("getProjectRank", () => {
  it("calcule le rang dans le monde et dans le campus", async () => {
    const { cache, gateway, student } = setup();
    const ranks = await getProjectRank(gateway, cache, student, 1314);
    expect(ranks.projectId).toBe(1314);
    expect(ranks.world).toMatchObject({ rank: 11, total: 500 });
    expect(ranks.world.topPercent).toBeCloseTo(2.2);
    expect(ranks.campus).toMatchObject({ rank: 3, total: 40 });
    expect(ranks.campus?.topPercent).toBeCloseTo(7.5);
  });

  it("n'a pas de rang campus quand l'étudiant n'a pas de campus", async () => {
    const { cache, gateway, student } = setup([attempt()], null);
    const ranks = await getProjectRank(gateway, cache, student, 1314);
    expect(ranks.campus).toBeNull();
    expect(ranks.world.rank).toBe(11);
    expect(gateway.calls.every((c) => (c.args[1] as ValidationCountFilter).campusId === undefined)).toBe(true);
  });

  it("passe au gateway before = markedAt du profil, et le campus pour le rang campus", async () => {
    const { cache, gateway, student } = setup();
    await getProjectRank(gateway, cache, student, 1314);
    const filters = gateway.calls.map((c) => c.args[1] as ValidationCountFilter);
    expect(filters).toHaveLength(4);
    expect(filters).toContainEqual({ campusId: undefined, before: MARKED_AT });
    expect(filters).toContainEqual({ campusId: 12, before: MARKED_AT });
    expect(filters).toContainEqual({ campusId: undefined });
    expect(filters).toContainEqual({ campusId: 12 });
    expect(gateway.calls.every((c) => c.args[0] === 1314)).toBe(true);
  });

  it("fait 4 requêtes la première fois et 0 la deuxième (cache)", async () => {
    const { cache, gateway, student } = setup();
    await getProjectRank(gateway, cache, student, 1314);
    expect(gateway.count("countValidations")).toBe(4);
    const second = await getProjectRank(gateway, cache, student, 1314);
    expect(gateway.count("countValidations")).toBe(4);
    expect(second.world.rank).toBe(11);
  });

  it("fait 2 requêtes sans campus", async () => {
    const { cache, gateway, student } = setup([attempt()], null);
    await getProjectRank(gateway, cache, student, 1314);
    expect(gateway.count("countValidations")).toBe(2);
  });

  it("garde le nombre de validations antérieures sans expiration mais relit le total après 24 h", async () => {
    const { clock, cache, gateway, student } = setup();
    await getProjectRank(gateway, cache, student, 1314);
    clock.now += TOTAL_TTL_SECONDS * 1000;
    gateway.validations = (id, filter) => (filter.before ? answer(id, filter) : 999);
    const ranks = await getProjectRank(gateway, cache, student, 1314);
    expect(gateway.count("countValidations")).toBe(6);
    expect(ranks.world).toMatchObject({ rank: 11, total: 999 });
  });

  it("met en cache un nombre de validations antérieures à 0 (rang 1)", async () => {
    const { cache, gateway, student } = setup();
    gateway.validations = (_id, filter) => (filter.before ? 0 : 5);
    const first = await getProjectRank(gateway, cache, student, 1314);
    await getProjectRank(gateway, cache, student, 1314);
    expect(first.world.rank).toBe(1);
    expect(gateway.count("countValidations")).toBe(4);
  });

  it("ramène le total au rang quand le total lu est incohérent", async () => {
    const { cache, gateway, student } = setup();
    gateway.validations = (_id, filter) => (filter.before ? 10 : 3);
    const ranks = await getProjectRank(gateway, cache, student, 1314);
    expect(ranks.world).toEqual({ rank: 11, total: 11, topPercent: 100 });
  });

  it("ne partage pas le cache entre deux projets", async () => {
    const { cache, gateway, student } = setup([attempt(), attempt({ projectId: 1315 })]);
    await getProjectRank(gateway, cache, student, 1314);
    await getProjectRank(gateway, cache, student, 1315);
    expect(gateway.count("countValidations")).toBe(8);
  });

  it("ne partage pas le nombre de validations antérieures entre deux étudiants", async () => {
    const { cache, gateway, student } = setup();
    await getProjectRank(gateway, cache, student, 1314);
    await getProjectRank(gateway, cache, { ...student, id: 7 }, 1314);
    // 2 « avant » de plus (monde + campus) ; les totaux sont partagés.
    expect(gateway.count("countValidations")).toBe(6);
  });

  it("lève ProjectNotValidatedError pour un projet non validé", async () => {
    const { cache, gateway, student } = setup([attempt({ validated: false })]);
    const error = await getProjectRank(gateway, cache, student, 1314).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProjectNotValidatedError);
    expect((error as ProjectNotValidatedError).projectId).toBe(1314);
    expect(gateway.count()).toBe(0);
  });

  it("lève ProjectNotValidatedError pour un projet validé sans date de correction", async () => {
    const { cache, gateway, student } = setup([attempt({ markedAt: null })]);
    await expect(getProjectRank(gateway, cache, student, 1314)).rejects.toBeInstanceOf(ProjectNotValidatedError);
    expect(gateway.count()).toBe(0);
  });

  it("lève ProjectNotValidatedError pour un projet absent du profil", async () => {
    const { cache, gateway, student } = setup();
    await expect(getProjectRank(gateway, cache, student, 9999)).rejects.toBeInstanceOf(ProjectNotValidatedError);
  });
});
