import { describe, expect, it } from "vitest";
import {
  countRncpEvents,
  mapCoalition,
  mapEvaluation,
  mapLocationStats,
  mapStudent,
} from "./mappers";

// Fixture synthétique reprenant la forme de GET /v2/me.
function meFixture(): Record<string, unknown> {
  return {
    id: 4242,
    login: "jdupont",
    displayname: "Jean Dupont",
    usual_full_name: "Jean Dupont (usuel)",
    correction_point: 7,
    wallet: 120,
    image: {
      link: "https://cdn.test/jdupont.jpg",
      versions: {
        large: "https://cdn.test/large_jdupont.jpg",
        medium: "https://cdn.test/medium_jdupont.jpg",
      },
    },
    cursus_users: [
      {
        cursus_id: 9,
        level: 4.2,
        begin_at: "2025-08-01T08:00:00.000Z",
        blackholed_at: null,
        skills: [{ name: "Piscine C", level: 3 }],
      },
      {
        cursus_id: 21,
        level: 8.37,
        begin_at: "2025-09-15T08:00:00.000Z",
        blackholed_at: "2026-12-30T00:00:00.000Z",
        skills: [
          { name: "Algorithms & AI", level: 6.5 },
          { name: "Rigor", level: 7.1 },
          { name: "Sans niveau" },
          { level: 2 },
        ],
      },
    ],
    campus_users: [
      { campus_id: 1, is_primary: false },
      { campus_id: 12, is_primary: true },
    ],
    campus: [
      { id: 1, name: "Paris" },
      { id: 12, name: "Lyon" },
    ],
    projects_users: [
      {
        status: "finished",
        final_mark: 100,
        "validated?": true,
        marked_at: "2025-10-01T10:00:00.000Z",
        cursus_ids: [21],
        project: { id: 1314, name: "Libft", parent_id: null },
      },
      {
        status: "finished",
        final_mark: 30,
        "validated?": false,
        marked_at: "2025-09-20T10:00:00.000Z",
        cursus_ids: [21],
        project: { id: 1314, name: "Libft", parent_id: null },
      },
      {
        status: "finished",
        final_mark: 100,
        "validated?": true,
        marked_at: "2025-08-20T10:00:00.000Z",
        cursus_ids: [9],
        project: { id: 1255, name: "C Piscine Shell 00", parent_id: null },
      },
      {
        status: "in_progress",
        final_mark: null,
        "validated?": null,
        marked_at: null,
        cursus_ids: [21],
        project: { id: 1315, name: "ft_printf", parent_id: 7 },
      },
    ],
  };
}

describe("mapStudent - fixture /v2/me réaliste", () => {
  const student = mapStudent(meFixture());

  it("lit l'identité", () => {
    expect(student).toMatchObject({ id: 4242, login: "jdupont", displayName: "Jean Dupont" });
  });

  it("préfère l'image medium", () => {
    expect(student.imageUrl).toBe("https://cdn.test/medium_jdupont.jpg");
  });

  it("choisit le campus primaire parmi plusieurs", () => {
    expect(student.campus).toEqual({ id: 12, name: "Lyon" });
  });

  it("lit niveau, blackhole et début du 42cursus et pas ceux de la piscine", () => {
    expect(student.level).toBe(8.37);
    expect(student.blackholedAt).toBe("2026-12-30T00:00:00.000Z");
    expect(student.cursusBeganAt).toBe("2025-09-15T08:00:00.000Z");
  });

  it("lit points de correction et wallet", () => {
    expect(student.correctionPoints).toBe(7);
    expect(student.wallet).toBe(120);
  });

  it("garde uniquement les compétences complètes du 42cursus", () => {
    expect(student.skills).toEqual([
      { name: "Algorithms & AI", level: 6.5 },
      { name: "Rigor", level: 7.1 },
    ]);
  });

  it("ignore les projets de la piscine (cursus_ids [9])", () => {
    expect(student.projects.map((p) => p.projectId)).not.toContain(1255);
  });

  it("dédoublonne les tentatives en gardant la validée", () => {
    const libft = student.projects.filter((p) => p.projectId === 1314);
    expect(libft).toHaveLength(1);
    expect(libft[0]).toMatchObject({ validated: true, finalMark: 100, markedAt: "2025-10-01T10:00:00.000Z" });
  });

  it("mappe un projet en cours avec des valeurs par défaut", () => {
    expect(student.projects.find((p) => p.projectId === 1315)).toEqual({
      projectId: 1315,
      name: "ft_printf",
      parentId: 7,
      status: "in_progress",
      finalMark: null,
      validated: false,
      markedAt: null,
      startedAt: null,
      retries: 0,
    });
  });

  it("lit la date d'inscription et le nombre de repasses", () => {
    const raw = meFixture();
    const projects = raw.projects_users as Record<string, unknown>[];
    projects.push({
      project: { id: 4242, name: "cub3d", parent_id: null },
      cursus_ids: [21],
      status: "finished",
      final_mark: 100,
      "validated?": true,
      marked_at: "2026-03-01T10:00:00.000Z",
      created_at: "2026-02-01T10:00:00.000Z",
      occurrence: 2,
    });
    const p = mapStudent(raw).projects.find((x) => x.projectId === 4242);
    expect(p).toMatchObject({ startedAt: "2026-02-01T10:00:00.000Z", retries: 2 });
  });

  it("ramène un nombre de repasses négatif à 0", () => {
    const raw = meFixture();
    (raw.projects_users as Record<string, unknown>[]).push({
      project: { id: 4343, name: "x" },
      cursus_ids: [21],
      occurrence: -3,
    });
    expect(mapStudent(raw).projects.find((x) => x.projectId === 4343)?.retries).toBe(0);
  });
});

describe("mapStudent - variantes", () => {
  it("retombe sur le premier campus_users quand aucun n'est primaire", () => {
    const raw = meFixture();
    raw.campus_users = [{ campus_id: 1, is_primary: false }, { campus_id: 12, is_primary: false }];
    expect(mapStudent(raw).campus).toEqual({ id: 1, name: "Paris" });
  });

  it("retombe sur le premier campus quand le campus primaire n'est pas dans la liste", () => {
    const raw = meFixture();
    raw.campus_users = [{ campus_id: 99, is_primary: true }];
    expect(mapStudent(raw).campus).toEqual({ id: 1, name: "Paris" });
  });

  it("renvoie un campus null sans campus", () => {
    const raw = meFixture();
    delete raw.campus;
    expect(mapStudent(raw).campus).toBeNull();
  });

  it("retombe sur image.link quand il n'y a pas de version medium", () => {
    const raw = meFixture();
    raw.image = { link: "https://cdn.test/a.jpg" };
    expect(mapStudent(raw).imageUrl).toBe("https://cdn.test/a.jpg");
  });

  it("renvoie une image null sans image", () => {
    const raw = meFixture();
    delete raw.image;
    expect(mapStudent(raw).imageUrl).toBeNull();
  });

  it("retombe sur usual_full_name puis sur le login pour le nom affiché", () => {
    const raw = meFixture();
    delete raw.displayname;
    expect(mapStudent(raw).displayName).toBe("Jean Dupont (usuel)");
    delete raw.usual_full_name;
    expect(mapStudent(raw).displayName).toBe("jdupont");
  });

  it("donne un nom par défaut à un projet sans nom", () => {
    const raw = meFixture();
    raw.projects_users = [{ cursus_ids: [21], project: { id: 5 } }];
    expect(mapStudent(raw).projects[0]).toMatchObject({ name: "Projet 5", status: "unknown" });
  });

  it("ignore les projets sans id de projet", () => {
    const raw = meFixture();
    raw.projects_users = [{ cursus_ids: [21], project: {} }, { cursus_ids: [21] }];
    expect(mapStudent(raw).projects).toEqual([]);
  });

  it("n'accepte validated? que s'il vaut exactement true", () => {
    const raw = meFixture();
    raw.projects_users = [{ cursus_ids: [21], "validated?": "true", project: { id: 5, name: "x" } }];
    expect(mapStudent(raw).projects[0].validated).toBe(false);
  });
});

describe("mapStudent - champs manquants", () => {
  it("applique les valeurs par défaut avec seulement id et login", () => {
    expect(mapStudent({ id: 1, login: "a" })).toEqual({
      id: 1,
      login: "a",
      displayName: "a",
      imageUrl: null,
      campus: null,
      level: 0,
      blackholedAt: null,
      cursusBeganAt: null,
      correctionPoints: 0,
      wallet: 0,
      skills: [],
      projects: [],
    });
  });

  it("applique les valeurs par défaut sans 42cursus (piscine seule)", () => {
    const raw = meFixture();
    raw.cursus_users = [(raw.cursus_users as unknown[])[0]];
    expect(mapStudent(raw)).toMatchObject({ level: 0, blackholedAt: null, cursusBeganAt: null, skills: [] });
  });

  it("ignore un wallet ou des points non numériques", () => {
    const raw = meFixture();
    raw.wallet = "beaucoup";
    raw.correction_point = null;
    expect(mapStudent(raw)).toMatchObject({ wallet: 0, correctionPoints: 0 });
  });

  it.each([
    ["id absent", { login: "a" }],
    ["login absent", { id: 1 }],
    ["id textuel", { id: "1", login: "a" }],
    ["login numérique", { id: 1, login: 5 }],
    ["objet vide", {}],
    ["null", null],
    ["tableau", []],
    ["chaîne", "x"],
  ])("lève une erreur quand %s", (_label, raw) => {
    expect(() => mapStudent(raw)).toThrow(/id ou login/);
  });
});

describe("mapLocationStats", () => {
  it("convertit « 05:23:11.000000 » en secondes", () => {
    expect(mapLocationStats({ "2026-12-01": "05:23:11.000000" })).toEqual({ "2026-12-01": 19391 });
  });

  it("accepte le format sans microsecondes", () => {
    expect(mapLocationStats({ "2026-12-01": "01:00:00" })).toEqual({ "2026-12-01": 3600 });
  });

  it("accepte plus de 24 heures et 0", () => {
    expect(mapLocationStats({ "2026-12-01": "100:00:00", "2026-12-02": "00:00:00.000000" })).toEqual({
      "2026-12-01": 360_000,
      "2026-12-02": 0,
    });
  });

  it("ignore valeurs et clés invalides", () => {
    expect(
      mapLocationStats({
        "2026-12-01": "abc",
        "2026-12-02": 3600,
        "2026-12-03": null,
        "2026-12-04": "1:2:3",
        "pas-un-jour": "01:00:00",
        "2026-12-05": "02:00:00",
      }),
    ).toEqual({ "2026-12-05": 7200 });
  });

  it("renvoie un objet vide pour une réponse inattendue", () => {
    expect(mapLocationStats(null)).toEqual({});
    expect(mapLocationStats([])).toEqual({});
    expect(mapLocationStats("x")).toEqual({});
  });
});

describe("countRncpEvents", () => {
  it("exclut les événements extern et association", () => {
    expect(
      countRncpEvents([{ kind: "conference" }, { kind: "extern" }, { kind: "association" }, { kind: "meet" }, {}]),
    ).toBe(3);
  });

  it("renvoie 0 pour une liste vide", () => {
    expect(countRncpEvents([])).toBe(0);
  });
});

describe("mapEvaluation", () => {
  it("lit note, date et drapeau", () => {
    expect(
      mapEvaluation({ final_mark: 100, begin_at: "2026-12-01T10:00:00.000Z", flag: { name: "Ok" } }),
    ).toEqual({ finalMark: 100, beginAt: "2026-12-01T10:00:00.000Z", flag: "Ok", filledAt: null, corrector: null, correcteds: [] });
  });

  it("renvoie des null pour les champs absents", () => {
    expect(mapEvaluation({})).toEqual({ finalMark: null, beginAt: null, flag: null, filledAt: null, corrector: null, correcteds: [] });
    expect(mapEvaluation(null)).toEqual({ finalMark: null, beginAt: null, flag: null, filledAt: null, corrector: null, correcteds: [] });
  });
});

describe("mapCoalition", () => {
  it("prend la première coalition", () => {
    expect(
      mapCoalition([
        { name: "The Gorgons", color: "#abcdef", image_url: "https://cdn.test/g.svg" },
        { name: "Autre", color: "#000000" },
      ]),
    ).toEqual({ name: "The Gorgons", color: "#abcdef", imageUrl: "https://cdn.test/g.svg" });
  });

  it("renvoie null pour une liste vide ou une réponse inattendue", () => {
    expect(mapCoalition([])).toBeNull();
    expect(mapCoalition(null)).toBeNull();
    expect(mapCoalition({})).toBeNull();
  });

  it("renvoie null quand la première coalition n'a pas de nom", () => {
    expect(mapCoalition([{ color: "#fff" }])).toBeNull();
  });

  it("met null pour couleur et image absentes", () => {
    expect(mapCoalition([{ name: "X" }])).toEqual({ name: "X", color: null, imageUrl: null });
  });
});
