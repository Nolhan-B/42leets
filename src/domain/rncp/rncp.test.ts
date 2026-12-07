import { describe, expect, it } from "vitest";
import {
  titleProgress,
  type Achievement,
  type PlannedScore,
  type Requirement,
  type RncpInput,
  type RncpOption,
  type RncpRules,
  type RncpTitle,
} from "./rncp";

const CORE = 100;
const GROUP_A = 200;
const GROUP_B = 201;
const GROUP_C = 202;
const PRO_A = 300;
const PRO_B = 301;
const PROJECT_A = 400;
const PROJECT_B = 401;
const PROJECT_C = 402;
const PISCINE = 900;
const MODULE_1 = 901;
const MODULE_FINAL = 902;
const SUITE_A = 500;
const SUITE_B = 501;

const DIFFICULTY: Record<number, number> = {
  [PROJECT_A]: 1000,
  [PROJECT_B]: 2000,
  [PROJECT_C]: 500,
  [MODULE_1]: 100,
  [MODULE_FINAL]: 300,
};

function option(overrides: Partial<RncpOption> = {}): RncpOption {
  return {
    name: "Option",
    requiredExperience: 0,
    requiredProjects: 0,
    projectIds: [],
    ...overrides,
  };
}

function makeTitle(overrides: Partial<RncpTitle> = {}): RncpTitle {
  return {
    id: "rncp-6-fictif",
    kind: "rncp-6",
    name: "Titre fictif",
    requiredLevel: 0,
    requiredEvents: 0,
    requiredProfessionalExperiences: 0,
    options: [],
    suite: option({ name: "Suite" }),
    ...overrides,
  };
}

function makeRules(overrides: Partial<RncpRules> = {}): RncpRules {
  return {
    coreProjectIds: [CORE],
    groupProjectIds: [GROUP_A, GROUP_B, GROUP_C],
    requiredGroupProjects: 0,
    piscines: [{ id: PISCINE, finalProjectId: MODULE_FINAL, moduleIds: [MODULE_1, MODULE_FINAL] }],
    professionalExperienceIds: [PRO_A, PRO_B],
    ...overrides,
  };
}

function done(finalMark = 100, markedAt: string | null = "2024-01-01T00:00:00Z"): Achievement {
  return { validated: true, finalMark, markedAt };
}

function failed(): Achievement {
  return { validated: false, finalMark: 40, markedAt: "2024-01-01T00:00:00Z" };
}

function plan(grade: number, coalitionBonus = false): PlannedScore {
  return { grade, coalitionBonus };
}

interface InputSpec {
  level?: number;
  projectedLevel?: number;
  events?: number;
  achievements?: [number, Achievement][];
  planned?: [number, PlannedScore][];
}

function makeInput(spec: InputSpec = {}): RncpInput {
  const level = spec.level ?? 0;
  return {
    level,
    projectedLevel: spec.projectedLevel ?? level,
    events: spec.events ?? 0,
    achievements: new Map(spec.achievements ?? []),
    planned: new Map(spec.planned ?? []),
    experienceOf: (id) => DIFFICULTY[id] ?? 0,
  };
}

function requirementOf(
  result: ReturnType<typeof titleProgress>,
  label: string,
): Requirement {
  const found = result.requirements.find((r) => r.label === label);
  if (!found) throw new Error(`Exigence introuvable : ${label}`);
  return found;
}

describe("titleProgress : niveau", () => {
  const title = makeTitle({ requiredLevel: 10 });

  it("est atteint quand le niveau réel égale le niveau requis", () => {
    const r = requirementOf(titleProgress(title, makeRules(), makeInput({ level: 10 })), "Niveau");
    expect(r).toMatchObject({ current: 10, required: 10, met: true, metWithPlan: false });
  });

  it("n'est pas atteint juste sous le niveau requis", () => {
    const r = requirementOf(titleProgress(title, makeRules(), makeInput({ level: 9.99 })), "Niveau");
    expect(r.met).toBe(false);
  });

  it("est atteint avec le plan quand seul le niveau projeté suffit", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ level: 8, projectedLevel: 11 })),
      "Niveau",
    );
    expect(r).toMatchObject({ current: 8, projected: 11, met: false, metWithPlan: true });
  });

  it("ignore un niveau projeté inférieur au niveau réel", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ level: 8, projectedLevel: 3 })),
      "Niveau",
    );
    expect(r.projected).toBe(8);
  });

  it("n'est pas atteint même avec le plan si le niveau projeté reste insuffisant", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ level: 8, projectedLevel: 9 })),
      "Niveau",
    );
    expect(r).toMatchObject({ met: false, metWithPlan: false });
  });
});

describe("titleProgress : événements", () => {
  const title = makeTitle({ requiredEvents: 3 });

  it("est atteint quand le nombre d'événements égale le requis", () => {
    const r = requirementOf(titleProgress(title, makeRules(), makeInput({ events: 3 })), "Événements");
    expect(r).toMatchObject({ current: 3, met: true, metWithPlan: false });
  });

  it("n'est pas atteint avec un événement de moins, plan compris", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ events: 2, planned: [[PROJECT_A, plan(100)]] })),
      "Événements",
    );
    expect(r).toMatchObject({ projected: 2, met: false, metWithPlan: false });
  });
});

describe("titleProgress : expériences professionnelles", () => {
  const title = makeTitle({ requiredProfessionalExperiences: 2 });
  const label = "Expériences professionnelles";

  it("compte les expériences validées", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ achievements: [[PRO_A, done()], [PRO_B, done()]] })),
      label,
    );
    expect(r).toMatchObject({ current: 2, met: true });
  });

  it("ne compte pas une expérience non validée", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ achievements: [[PRO_A, done()], [PRO_B, failed()]] })),
      label,
    );
    expect(r).toMatchObject({ current: 1, met: false });
  });

  it("ajoute les expériences prévues au projeté sans les compter en réel", () => {
    const r = requirementOf(
      titleProgress(
        title,
        makeRules(),
        makeInput({ achievements: [[PRO_A, done()]], planned: [[PRO_B, plan(100)]] }),
      ),
      label,
    );
    expect(r).toMatchObject({ current: 1, projected: 2, met: false, metWithPlan: true });
  });

  it("ne compte pas deux fois une expérience validée et prévue", () => {
    const r = requirementOf(
      titleProgress(
        title,
        makeRules(),
        makeInput({ achievements: [[PRO_A, done()]], planned: [[PRO_A, plan(100)]] }),
      ),
      label,
    );
    expect(r.projected).toBe(1);
  });

  it("ignore une expérience prévue avec une note de 0", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ planned: [[PRO_A, plan(0)]] })),
      label,
    );
    expect(r.projected).toBe(0);
  });

  it("compte une seule fois un identifiant en double dans les règles", () => {
    const rules = makeRules({ professionalExperienceIds: [PRO_A, PRO_A] });
    const r = requirementOf(
      titleProgress(title, rules, makeInput({ achievements: [[PRO_A, done()]] })),
      label,
    );
    expect(r.current).toBe(1);
  });
});

describe("titleProgress : tronc commun", () => {
  const label = "Tronc commun terminé";
  const title = makeTitle();

  it("est atteint quand le projet de tronc commun est validé", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ achievements: [[CORE, done()]] })),
      label,
    );
    expect(r).toMatchObject({ current: 1, projected: 1, met: true, metWithPlan: false });
  });

  it("est atteint seulement avec le plan quand le tronc commun est prévu", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ planned: [[CORE, plan(100)]] })),
      label,
    );
    expect(r).toMatchObject({ current: 0, projected: 1, met: false, metWithPlan: true });
  });

  it("n'est pas atteint quand le tronc commun est absent", () => {
    const r = requirementOf(titleProgress(title, makeRules(), makeInput()), label);
    expect(r).toMatchObject({ current: 0, projected: 0, met: false, metWithPlan: false });
  });

  it("n'est pas atteint quand le tronc commun est échoué", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ achievements: [[CORE, failed()]] })),
      label,
    );
    expect(r.met).toBe(false);
  });

  it("n'est pas atteint avec le plan quand la note prévue est 0", () => {
    const r = requirementOf(
      titleProgress(title, makeRules(), makeInput({ planned: [[CORE, plan(0)]] })),
      label,
    );
    expect(r.metWithPlan).toBe(false);
  });

  it("accepte n'importe lequel des projets de tronc commun", () => {
    const rules = makeRules({ coreProjectIds: [CORE, 101] });
    const r = requirementOf(
      titleProgress(title, rules, makeInput({ achievements: [[101, done()]] })),
      label,
    );
    expect(r.met).toBe(true);
  });
});

describe("titleProgress : projets de groupe", () => {
  const label = "Projets de groupe après le tronc commun";
  const title = makeTitle();
  const rules = makeRules({ requiredGroupProjects: 2 });
  const coreDate = "2024-06-01T12:00:00Z";

  it("compte les projets de groupe validés strictement après le tronc commun", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({
          achievements: [
            [CORE, done(100, coreDate)],
            [GROUP_A, done(100, "2024-06-01T12:00:01Z")],
            [GROUP_B, done(100, "2025-01-01T00:00:00Z")],
          ],
        }),
      ),
      label,
    );
    expect(r).toMatchObject({ current: 2, met: true });
  });

  it("ne compte pas un projet de groupe validé à la même date que le tronc commun", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({ achievements: [[CORE, done(100, coreDate)], [GROUP_A, done(100, coreDate)]] }),
      ),
      label,
    );
    expect(r.current).toBe(0);
  });

  it("ne compte pas un projet de groupe validé avant le tronc commun", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({
          achievements: [[CORE, done(100, coreDate)], [GROUP_A, done(100, "2024-01-01T00:00:00Z")]],
        }),
      ),
      label,
    );
    expect(r.current).toBe(0);
  });

  it("ne compte aucun projet de groupe réel quand le tronc commun n'est pas validé", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({ achievements: [[GROUP_A, done(100, "2025-01-01T00:00:00Z")]] }),
      ),
      label,
    );
    expect(r.current).toBe(0);
  });

  it("ne compte pas un projet de groupe non validé", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({ achievements: [[CORE, done(100, coreDate)], [GROUP_A, failed()]] }),
      ),
      label,
    );
    expect(r.current).toBe(0);
  });

  it("exclut le projet de tronc commun des projets de groupe", () => {
    const withCoreInGroups = makeRules({
      requiredGroupProjects: 1,
      groupProjectIds: [CORE, GROUP_A],
    });
    const r = requirementOf(
      titleProgress(title, withCoreInGroups, makeInput({ achievements: [[CORE, done(100, coreDate)]] })),
      label,
    );
    expect(r.current).toBe(0);
  });

  it("exclut le projet de tronc commun prévu des projets de groupe prévus", () => {
    const withCoreInGroups = makeRules({
      requiredGroupProjects: 1,
      groupProjectIds: [CORE, GROUP_A],
    });
    const r = requirementOf(
      titleProgress(title, withCoreInGroups, makeInput({ planned: [[CORE, plan(100)]] })),
      label,
    );
    expect(r.projected).toBe(0);
  });

  it("compte les projets de groupe prévus quand le tronc commun est validé", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({
          achievements: [[CORE, done(100, coreDate)], [GROUP_A, done(100, "2025-01-01T00:00:00Z")]],
          planned: [[GROUP_B, plan(100)]],
        }),
      ),
      label,
    );
    expect(r).toMatchObject({ current: 1, projected: 2, met: false, metWithPlan: true });
  });

  it("compte les projets de groupe prévus quand le tronc commun est prévu", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({ planned: [[CORE, plan(100)], [GROUP_A, plan(100)], [GROUP_B, plan(100)]] }),
      ),
      label,
    );
    expect(r).toMatchObject({ current: 0, projected: 2, metWithPlan: true });
  });

  it("ne compte pas les projets de groupe prévus sans tronc commun validé ni prévu", () => {
    const r = requirementOf(
      titleProgress(title, rules, makeInput({ planned: [[GROUP_A, plan(100)], [GROUP_B, plan(100)]] })),
      label,
    );
    expect(r.projected).toBe(0);
  });

  it("ne compte pas un projet de groupe prévu avec une note de 0", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({ achievements: [[CORE, done(100, coreDate)]], planned: [[GROUP_A, plan(0)]] }),
      ),
      label,
    );
    expect(r.projected).toBe(0);
  });

  it("ne compte pas comme prévu un projet de groupe déjà validé avant le tronc commun", () => {
    const r = requirementOf(
      titleProgress(
        title,
        rules,
        makeInput({
          achievements: [[CORE, done(100, coreDate)], [GROUP_A, done(100, "2024-01-01T00:00:00Z")]],
          planned: [[GROUP_A, plan(100)]],
        }),
      ),
      label,
    );
    expect(r).toMatchObject({ current: 0, projected: 0 });
  });

  it("utilise la date de validation la plus ancienne parmi plusieurs projets de tronc commun", () => {
    const multiCore = makeRules({ coreProjectIds: [CORE, 101], requiredGroupProjects: 1 });
    const r = requirementOf(
      titleProgress(
        title,
        multiCore,
        makeInput({
          achievements: [
            [CORE, done(100, "2024-06-01T00:00:00Z")],
            [101, done(100, "2024-01-01T00:00:00Z")],
            [GROUP_A, done(100, "2024-03-01T00:00:00Z")],
          ],
        }),
      ),
      label,
    );
    expect(r.current).toBe(1);
  });
});

describe("titleProgress : options (projets et XP)", () => {
  it("valide une option quand le nombre de projets et l'XP sont atteints", () => {
    const title = makeTitle({
      options: [option({ requiredProjects: 2, requiredExperience: 3000, projectIds: [PROJECT_A, PROJECT_B] })],
    });
    const result = titleProgress(
      title,
      makeRules(),
      makeInput({ achievements: [[PROJECT_A, done(100)], [PROJECT_B, done(100)]] }),
    );
    const o = result.options[0];
    expect(o.projects).toMatchObject({ current: 2, met: true });
    expect(o.experience).toMatchObject({ current: 3000, met: true });
    expect(o).toMatchObject({ met: true, metWithPlan: false });
  });

  it("calcule l'XP réelle comme difficulté × note / 100", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, done(80)]] }));
    expect(result.options[0].experience?.current).toBeCloseTo(800);
  });

  it("borne la note réelle à 125", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, done(200)]] }));
    expect(result.options[0].experience?.current).toBeCloseTo(1250);
  });

  it("borne une note réelle négative à 0", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, done(-10)]] }));
    expect(result.options[0].experience?.current).toBe(0);
  });

  it("n'applique aucun bonus coalition à l'XP réelle", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(
      title,
      makeRules(),
      makeInput({ achievements: [[PROJECT_A, done(100)]], planned: [[PROJECT_A, plan(100, true)]] }),
    );
    expect(result.options[0].experience?.current).toBe(1000);
  });

  it("ne compte pas l'XP d'un projet validé sans note", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const noMark: Achievement = { validated: true, finalMark: null, markedAt: null };
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, noMark]] }));
    expect(result.options[0].projects.current).toBe(1);
    expect(result.options[0].experience?.current).toBe(0);
  });

  it("ne compte pas l'XP d'un projet non validé", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, failed()]] }));
    expect(result.options[0].experience?.current).toBe(0);
    expect(result.options[0].projects.current).toBe(0);
  });

  it("ajoute l'XP prévue au projeté sans bonus coalition", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(title, makeRules(), makeInput({ planned: [[PROJECT_A, plan(100)]] }));
    expect(result.options[0].experience).toMatchObject({ current: 0, projected: 1000 });
  });

  it("applique le bonus coalition ×1.042 à l'XP prévue", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(title, makeRules(), makeInput({ planned: [[PROJECT_A, plan(100, true)]] }));
    expect(result.options[0].experience?.projected).toBeCloseTo(1042);
  });

  it("atteint l'XP requise seulement grâce au bonus coalition", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1040, projectIds: [PROJECT_A] })] });
    const sans = titleProgress(title, makeRules(), makeInput({ planned: [[PROJECT_A, plan(100)]] }));
    const avec = titleProgress(title, makeRules(), makeInput({ planned: [[PROJECT_A, plan(100, true)]] }));
    expect(sans.options[0].experience?.metWithPlan).toBe(false);
    expect(avec.options[0].experience?.metWithPlan).toBe(true);
  });

  it("ne compte pas deux fois un projet prévu déjà validé", () => {
    const title = makeTitle({
      options: [option({ requiredProjects: 1, requiredExperience: 1, projectIds: [PROJECT_A] })],
    });
    const result = titleProgress(
      title,
      makeRules(),
      makeInput({ achievements: [[PROJECT_A, done(100)]], planned: [[PROJECT_A, plan(100)]] }),
    );
    expect(result.options[0].projects).toMatchObject({ current: 1, projected: 1 });
    expect(result.options[0].experience).toMatchObject({ current: 1000, projected: 1000 });
  });

  it("ignore un projet prévu avec une note de 0", () => {
    const title = makeTitle({
      options: [option({ requiredProjects: 1, requiredExperience: 1, projectIds: [PROJECT_A] })],
    });
    const result = titleProgress(title, makeRules(), makeInput({ planned: [[PROJECT_A, plan(0)]] }));
    expect(result.options[0].projects.projected).toBe(0);
    expect(result.options[0].experience?.projected).toBe(0);
  });

  it("compte une seule fois un projet en double dans une option", () => {
    const title = makeTitle({
      options: [option({ requiredProjects: 2, requiredExperience: 1, projectIds: [PROJECT_A, PROJECT_A] })],
    });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, done(100)]] }));
    expect(result.options[0].projects.current).toBe(1);
    expect(result.options[0].experience?.current).toBe(1000);
  });

  it("marque l'option metWithPlan quand les projets prévus comblent le manque", () => {
    const title = makeTitle({
      options: [option({ requiredProjects: 2, requiredExperience: 3000, projectIds: [PROJECT_A, PROJECT_B] })],
    });
    const result = titleProgress(
      title,
      makeRules(),
      makeInput({ achievements: [[PROJECT_A, done(100)]], planned: [[PROJECT_B, plan(100)]] }),
    );
    expect(result.options[0]).toMatchObject({ met: false, metWithPlan: true });
  });

  it("n'atteint pas l'option si seul le nombre de projets est atteint", () => {
    const title = makeTitle({
      options: [option({ requiredProjects: 1, requiredExperience: 5000, projectIds: [PROJECT_A] })],
    });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, done(100)]] }));
    expect(result.options[0]).toMatchObject({ met: false, metWithPlan: false });
  });

  it("n'atteint pas l'option si seule l'XP est atteinte", () => {
    const title = makeTitle({
      options: [option({ requiredProjects: 2, requiredExperience: 1000, projectIds: [PROJECT_A, PROJECT_B] })],
    });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_B, done(100)]] }));
    expect(result.options[0].experience?.met).toBe(true);
    expect(result.options[0].met).toBe(false);
  });

  it("met metWithPlan à faux quand l'option est déjà atteinte", () => {
    const title = makeTitle({ options: [option({ requiredProjects: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(
      title,
      makeRules(),
      makeInput({ achievements: [[PROJECT_A, done(100)]], planned: [[PROJECT_B, plan(100)]] }),
    );
    expect(result.options[0]).toMatchObject({ met: true, metWithPlan: false });
  });

  it("évalue chaque option indépendamment", () => {
    const title = makeTitle({
      options: [
        option({ name: "A", requiredProjects: 1, projectIds: [PROJECT_A] }),
        option({ name: "B", requiredProjects: 1, projectIds: [PROJECT_B] }),
      ],
    });
    const result = titleProgress(title, makeRules(), makeInput({ achievements: [[PROJECT_A, done(100)]] }));
    expect(result.options.map((o) => [o.name, o.met])).toEqual([
      ["A", true],
      ["B", false],
      ["Suite", true],
    ]);
  });
});

describe("titleProgress : piscines", () => {
  const piscineTitle = makeTitle({
    options: [option({ requiredProjects: 1, requiredExperience: 1, projectIds: [PISCINE] })],
  });

  it("valide la piscine via son module final", () => {
    const result = titleProgress(
      piscineTitle,
      makeRules(),
      makeInput({ achievements: [[MODULE_FINAL, done(100)]] }),
    );
    expect(result.options[0].projects).toMatchObject({ current: 1, met: true });
  });

  it("ne valide pas la piscine quand seul un autre module est validé", () => {
    const result = titleProgress(
      piscineTitle,
      makeRules(),
      makeInput({ achievements: [[MODULE_1, done(100)]] }),
    );
    expect(result.options[0].projects.current).toBe(0);
  });

  it("ne valide pas la piscine quand l'id de la piscine elle-même est validé", () => {
    const result = titleProgress(
      piscineTitle,
      makeRules(),
      makeInput({ achievements: [[PISCINE, done(100)]] }),
    );
    expect(result.options[0].projects.current).toBe(0);
  });

  it("additionne l'XP de tous les modules validés", () => {
    const result = titleProgress(
      piscineTitle,
      makeRules(),
      makeInput({ achievements: [[MODULE_1, done(100)], [MODULE_FINAL, done(100)]] }),
    );
    expect(result.options[0].experience?.current).toBe(400);
  });

  it("compte l'XP d'un module validé même quand la piscine n'est pas validée", () => {
    const result = titleProgress(
      piscineTitle,
      makeRules(),
      makeInput({ achievements: [[MODULE_1, done(100)]] }),
    );
    expect(result.options[0].experience?.current).toBe(100);
  });

  it("ajoute l'XP des modules prévus à l'XP simulée", () => {
    const result = titleProgress(
      piscineTitle,
      makeRules(),
      makeInput({
        achievements: [[MODULE_1, done(100)]],
        planned: [[MODULE_FINAL, plan(100)]],
      }),
    );
    expect(result.options[0].experience).toMatchObject({ current: 100, projected: 400 });
    expect(result.options[0].projects).toMatchObject({ current: 0, projected: 1 });
  });

  it("ne compte pas la piscine prévue quand seul un module non final est prévu", () => {
    const result = titleProgress(
      piscineTitle,
      makeRules(),
      makeInput({ planned: [[MODULE_1, plan(100)]] }),
    );
    expect(result.options[0].projects.projected).toBe(0);
    expect(result.options[0].experience?.projected).toBe(100);
  });
});

describe("titleProgress : Suite", () => {
  const title = makeTitle({
    suite: option({ name: "Suite", requiredProjects: 2, projectIds: [SUITE_A, SUITE_B] }),
  });

  it("n'a pas d'exigence d'XP", () => {
    const result = titleProgress(title, makeRules(), makeInput());
    const suite = result.options[result.options.length - 1];
    expect(suite.name).toBe("Suite");
    expect(suite.experience).toBeNull();
  });

  it("ne tient compte que du nombre de projets", () => {
    const result = titleProgress(
      title,
      makeRules(),
      makeInput({ achievements: [[SUITE_A, done(100)], [SUITE_B, done(100)]] }),
    );
    const suite = result.options[result.options.length - 1];
    expect(suite).toMatchObject({ met: true, metWithPlan: false });
  });

  it("est atteinte avec le plan quand un projet prévu comble le manque", () => {
    const result = titleProgress(
      title,
      makeRules(),
      makeInput({ achievements: [[SUITE_A, done(100)]], planned: [[SUITE_B, plan(100)]] }),
    );
    const suite = result.options[result.options.length - 1];
    expect(suite).toMatchObject({ met: false, metWithPlan: true });
  });

  it("vient après les options du titre", () => {
    const withOption = makeTitle({ options: [option({ name: "Opt" })] });
    const result = titleProgress(withOption, makeRules(), makeInput());
    expect(result.options.map((o) => o.name)).toEqual(["Opt", "Suite"]);
  });
});

describe("titleProgress : exigences globales", () => {
  it("expose les cinq exigences dans l'ordre", () => {
    const result = titleProgress(makeTitle(), makeRules(), makeInput());
    expect(result.requirements.map((r) => r.label)).toEqual([
      "Niveau",
      "Événements",
      "Expériences professionnelles",
      "Tronc commun terminé",
      "Projets de groupe après le tronc commun",
    ]);
  });

  it("renvoie le titre fourni", () => {
    const title = makeTitle();
    expect(titleProgress(title, makeRules(), makeInput()).title).toBe(title);
  });
});

describe("titleProgress : complete et completeWithPlan", () => {
  const title = makeTitle({
    requiredLevel: 10,
    requiredEvents: 1,
    requiredProfessionalExperiences: 1,
    options: [option({ requiredProjects: 1, requiredExperience: 1000, projectIds: [PROJECT_A] })],
    suite: option({ name: "Suite", requiredProjects: 1, projectIds: [SUITE_A] }),
  });
  const rules = makeRules({ requiredGroupProjects: 1 });
  const afterCore = "2025-01-01T00:00:00Z";

  const fullAchievements: [number, Achievement][] = [
    [PRO_A, done()],
    [CORE, done(100, "2024-01-01T00:00:00Z")],
    [GROUP_A, done(100, afterCore)],
    [PROJECT_A, done(100)],
    [SUITE_A, done(100)],
  ];

  it("est complet quand toutes les exigences et toutes les options sont atteintes", () => {
    const result = titleProgress(
      title,
      rules,
      makeInput({ level: 10, events: 1, achievements: fullAchievements }),
    );
    expect(result.complete).toBe(true);
    expect(result.completeWithPlan).toBe(false);
  });

  it("n'est pas complet quand une seule exigence manque", () => {
    const result = titleProgress(
      title,
      rules,
      makeInput({ level: 9, events: 1, achievements: fullAchievements }),
    );
    expect(result.complete).toBe(false);
  });

  it("n'est pas complet quand une option manque", () => {
    const result = titleProgress(
      title,
      rules,
      makeInput({
        level: 10,
        events: 1,
        achievements: fullAchievements.filter(([id]) => id !== SUITE_A),
      }),
    );
    expect(result.complete).toBe(false);
  });

  it("est complet avec le plan quand les projets prévus comblent tous les manques", () => {
    const result = titleProgress(
      title,
      rules,
      makeInput({
        level: 8,
        projectedLevel: 10,
        events: 1,
        achievements: fullAchievements.filter(([id]) => id !== SUITE_A && id !== GROUP_A),
        planned: [[SUITE_A, plan(100)], [GROUP_A, plan(100)]],
      }),
    );
    expect(result.complete).toBe(false);
    expect(result.completeWithPlan).toBe(true);
  });

  it("n'est pas complet avec le plan quand une exigence n'est atteignable ni réellement ni avec le plan", () => {
    const result = titleProgress(
      title,
      rules,
      makeInput({
        level: 10,
        events: 0,
        achievements: fullAchievements.filter(([id]) => id !== SUITE_A),
        planned: [[SUITE_A, plan(100)]],
      }),
    );
    expect(result.completeWithPlan).toBe(false);
  });

  it("n'est pas complet avec le plan quand une option n'est atteignable ni réellement ni avec le plan", () => {
    const result = titleProgress(
      title,
      rules,
      makeInput({
        level: 10,
        events: 1,
        achievements: fullAchievements.filter(([id]) => id !== PROJECT_A),
      }),
    );
    expect(result.complete).toBe(false);
    expect(result.completeWithPlan).toBe(false);
  });

  it("n'est pas complet avec le plan quand rien n'est fait ni prévu", () => {
    const result = titleProgress(title, rules, makeInput());
    expect(result.complete).toBe(false);
    expect(result.completeWithPlan).toBe(false);
  });
});

describe("titleProgress - note prévue hors bornes", () => {
  it("ramène une note prévue supérieure à 125 à 125 au lieu de planter", () => {
    const title = makeTitle({ options: [option({ requiredExperience: 1, projectIds: [PROJECT_A] })] });
    const result = titleProgress(title, makeRules(), makeInput({ planned: [[PROJECT_A, plan(500)]] }));
    expect(result.options[0].experience?.projected).toBeCloseTo(1250);
  });
});
