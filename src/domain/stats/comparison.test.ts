import { describe, expect, it } from "vitest";
import type { ProjectAttempt } from "../student/student";
import { compareProjects } from "./comparison";

function p(projectId: number, name: string, overrides: Partial<ProjectAttempt> = {}): ProjectAttempt {
  return {
    projectId,
    name,
    parentId: null,
    status: "finished",
    finalMark: 100,
    validated: true,
    markedAt: "2026-01-10T10:00:00.000Z",
    startedAt: null,
    retries: 0,
    ...overrides,
  };
}

describe("compareProjects", () => {
  it("renvoie des listes vides sans projet", () => {
    expect(compareProjects([], [])).toEqual({ shared: [], onlyMine: [], onlyTheirs: [] });
  });

  it("sépare communs et propres à chacun", () => {
    const result = compareProjects(
      [p(1, "Libft"), p(2, "Printf")],
      [p(1, "Libft"), p(3, "Minishell")],
    );
    expect(result.shared.map((s) => s.name)).toEqual(["Libft"]);
    expect(result.onlyMine).toEqual(["Printf"]);
    expect(result.onlyTheirs).toEqual(["Minishell"]);
  });

  it("ignore les projets non validés des deux côtés", () => {
    const result = compareProjects(
      [p(1, "Libft", { validated: false }), p(2, "Printf", { validated: false })],
      [p(1, "Libft"), p(2, "Printf", { validated: false })],
    );
    expect(result.shared).toEqual([]);
    expect(result.onlyMine).toEqual([]);
    expect(result.onlyTheirs).toEqual(["Libft"]);
  });

  it("firstBy = me quand j'ai validé un jour plus tôt", () => {
    const r = compareProjects(
      [p(1, "A", { markedAt: "2026-01-01T23:00:00.000Z" })],
      [p(1, "A", { markedAt: "2026-01-02T01:00:00.000Z" })],
    );
    expect(r.shared[0].firstBy).toBe("me");
  });

  it("firstBy = them quand l'autre a validé un jour plus tôt", () => {
    const r = compareProjects(
      [p(1, "A", { markedAt: "2026-02-01T00:00:00.000Z" })],
      [p(1, "A", { markedAt: "2026-01-01T00:00:00.000Z" })],
    );
    expect(r.shared[0].firstBy).toBe("them");
  });

  it("firstBy = tie le même jour, quelle que soit l'heure", () => {
    const r = compareProjects(
      [p(1, "A", { markedAt: "2026-01-01T08:00:00.000Z" })],
      [p(1, "A", { markedAt: "2026-01-01T20:00:00.000Z" })],
    );
    expect(r.shared[0].firstBy).toBe("tie");
  });

  it("firstBy = null quand une date manque", () => {
    expect(
      compareProjects([p(1, "A", { markedAt: null })], [p(1, "A")]).shared[0].firstBy,
    ).toBeNull();
    expect(
      compareProjects([p(1, "A")], [p(1, "A", { markedAt: null })]).shared[0].firstBy,
    ).toBeNull();
  });

  it("conserve les dates de chacun dans le projet commun", () => {
    const r = compareProjects(
      [p(1, "A", { markedAt: "2026-01-01T00:00:00.000Z" })],
      [p(1, "A", { markedAt: null })],
    );
    expect(r.shared[0]).toEqual({
      projectId: 1,
      name: "A",
      mineAt: "2026-01-01T00:00:00.000Z",
      theirsAt: null,
      firstBy: null,
    });
  });

  it("trie communs et propres à chacun par nom", () => {
    const r = compareProjects(
      [p(1, "Zeta"), p(2, "Alpha"), p(3, "Mu"), p(4, "Oméga")],
      [p(1, "Zeta"), p(2, "Alpha"), p(5, "Yo"), p(6, "Bêta"), p(7, "Ab")],
    );
    expect(r.shared.map((s) => s.name)).toEqual(["Alpha", "Zeta"]);
    expect(r.onlyMine).toEqual(["Mu", "Oméga"]);
    expect(r.onlyTheirs).toEqual(["Ab", "Bêta", "Yo"]);
  });

  it("retient la tentative validée quand un projet apparaît plusieurs fois", () => {
    const r = compareProjects(
      [p(1, "A", { validated: false, markedAt: "2026-05-01T00:00:00.000Z" }), p(1, "A")],
      [p(1, "A")],
    );
    expect(r.shared).toHaveLength(1);
    expect(r.shared[0].mineAt).toBe("2026-01-10T10:00:00.000Z");
  });
});
