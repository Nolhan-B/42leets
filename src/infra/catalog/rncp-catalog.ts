import "server-only";

// Règles RNCP reprises de 42calculator (https://github.com/lucas-ht/42calculator),
// sous licence GPL-3.0, vérifiées par leur auteur sur les articles RNCP de l'intra.
import rncpData from "../../../data/rncp_21.json";
import rulesData from "../../../data/rncp_rules_21.json";
import type { RncpRules, RncpTitle } from "@/domain/rncp/rncp";

/** Date de la dernière vérification des règles par rapport à l'intra. */
export const RNCP_RULES_CHECKED_AT = rulesData.checked_at;

function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getRncpTitles(): RncpTitle[] {
  return rncpData.rncp.map((t) => ({
    id: `${t.type}-${slug(t.title)}`,
    kind: t.type === "rncp-7" ? "rncp-7" : "rncp-6",
    name: t.title,
    requiredLevel: t.level,
    requiredEvents: t.number_of_events,
    requiredProfessionalExperiences: t.number_of_experiences,
    options: t.options.map((o) => ({
      name: o.title,
      requiredExperience: o.experience,
      requiredProjects: o.number_of_projects,
      projectIds: o.projects,
    })),
    suite: {
      name: "Suite",
      requiredExperience: 0,
      requiredProjects: t.number_of_suite,
      projectIds: rncpData.suite.projects,
    },
  }));
}

export function getRncpRules(): RncpRules {
  return {
    coreProjectIds: rulesData.core_project_ids,
    groupProjectIds: rulesData.group_project_ids,
    requiredGroupProjects: rulesData.number_of_group_projects,
    piscines: rulesData.piscines.map((p) => ({
      id: p.id,
      finalProjectId: p.final_project_id,
      moduleIds: p.project_ids,
    })),
    professionalExperienceIds: rncpData.experience.projects,
  };
}
