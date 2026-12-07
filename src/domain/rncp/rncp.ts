import { MAX_GRADE, projectExperience } from "../xp/project-experience";

export interface RncpOption {
  name: string;
  requiredExperience: number;
  requiredProjects: number;
  projectIds: number[];
}

export interface RncpTitle {
  id: string;
  kind: "rncp-6" | "rncp-7";
  name: string;
  requiredLevel: number;
  requiredEvents: number;
  requiredProfessionalExperiences: number;
  options: RncpOption[];
  /** Projets « Suite » : seul le nombre compte, pas l'XP. */
  suite: RncpOption;
}

export interface Piscine {
  id: number;
  /** Le module dont la validation vaut validation de la piscine. */
  finalProjectId: number;
  moduleIds: number[];
}

export interface RncpRules {
  /** Projet(s) de fin de tronc commun (ft_transcendence). */
  coreProjectIds: number[];
  groupProjectIds: number[];
  requiredGroupProjects: number;
  piscines: Piscine[];
  professionalExperienceIds: number[];
}

export interface Achievement {
  validated: boolean;
  finalMark: number | null;
  markedAt: string | null;
}

export interface PlannedScore {
  grade: number;
  coalitionBonus: boolean;
}

export interface RncpInput {
  level: number;
  /** Niveau après les projets du plan du calculateur. */
  projectedLevel: number;
  events: number;
  achievements: ReadonlyMap<number, Achievement>;
  planned: ReadonlyMap<number, PlannedScore>;
  /** XP de base (difficulté) d'un projet, 0 si inconnue. */
  experienceOf: (projectId: number) => number;
}

export interface Requirement {
  label: string;
  current: number;
  /** Valeur en comptant les projets prévus dans le calculateur. */
  projected: number;
  required: number;
  met: boolean;
  /** Atteint seulement grâce aux projets prévus. */
  metWithPlan: boolean;
}

export interface OptionProgress {
  name: string;
  projects: Requirement;
  experience: Requirement | null;
  met: boolean;
  metWithPlan: boolean;
}

export interface TitleProgress {
  title: RncpTitle;
  requirements: Requirement[];
  options: OptionProgress[];
  /** Titre obtenu avec les projets déjà validés. */
  complete: boolean;
  /** Titre obtenu en ajoutant les projets prévus. */
  completeWithPlan: boolean;
}

function requirement(label: string, current: number, projected: number, required: number): Requirement {
  const met = current >= required;
  return { label, current, projected, required, met, metWithPlan: !met && projected >= required };
}

function realExperience(input: RncpInput, projectId: number): number {
  const achievement = input.achievements.get(projectId);
  if (!achievement?.validated || achievement.finalMark === null) return 0;
  const grade = Math.min(Math.max(achievement.finalMark, 0), MAX_GRADE);
  return projectExperience(input.experienceOf(projectId), grade, false);
}

function plannedExperience(input: RncpInput, projectId: number): number {
  if (input.achievements.get(projectId)?.validated) return 0;
  const plan = input.planned.get(projectId);
  if (!plan || plan.grade <= 0) return 0;
  const grade = Math.min(plan.grade, MAX_GRADE);
  return projectExperience(input.experienceOf(projectId), grade, plan.coalitionBonus);
}

function isValidated(input: RncpInput, projectId: number): boolean {
  return input.achievements.get(projectId)?.validated === true;
}

function isPlanned(input: RncpInput, projectId: number): boolean {
  return !isValidated(input, projectId) && (input.planned.get(projectId)?.grade ?? 0) > 0;
}

interface Contribution {
  validated: boolean;
  planned: boolean;
  experience: number;
  plannedExperience: number;
}

/**
 * Apport d'un projet à une option. Une piscine est validée par son module
 * final et rapporte l'XP de chacun de ses modules validés.
 */
function contribution(input: RncpInput, piscines: ReadonlyMap<number, Piscine>, projectId: number): Contribution {
  const piscine = piscines.get(projectId);
  const completionId = piscine?.finalProjectId ?? projectId;
  const parts = piscine?.moduleIds ?? [projectId];
  return {
    validated: isValidated(input, completionId),
    planned: isPlanned(input, completionId),
    experience: parts.reduce((sum, id) => sum + realExperience(input, id), 0),
    plannedExperience: parts.reduce((sum, id) => sum + plannedExperience(input, id), 0),
  };
}

function optionProgress(
  input: RncpInput,
  piscines: ReadonlyMap<number, Piscine>,
  option: RncpOption,
  countExperience: boolean,
): OptionProgress {
  const parts = [...new Set(option.projectIds)].map((id) => contribution(input, piscines, id));
  const validated = parts.filter((p) => p.validated).length;
  const planned = parts.filter((p) => p.planned).length;
  const experience = parts.reduce((sum, p) => sum + p.experience, 0);
  const extra = parts.reduce((sum, p) => sum + p.plannedExperience, 0);

  const projects = requirement("Projets", validated, validated + planned, option.requiredProjects);
  const xp = countExperience
    ? requirement("XP", experience, experience + extra, option.requiredExperience)
    : null;
  const met = projects.met && (xp?.met ?? true);
  return {
    name: option.name,
    projects,
    experience: xp,
    met,
    metWithPlan: !met && (projects.met || projects.metWithPlan) && (!xp || xp.met || xp.metWithPlan),
  };
}

/** Projets de groupe validés après la fin du tronc commun (règle 42). */
function groupProjects(input: RncpInput, rules: RncpRules): { current: number; projected: number; coreDone: boolean; corePlanned: boolean } {
  const coreDates = rules.coreProjectIds.flatMap((id) => {
    const a = input.achievements.get(id);
    return a?.validated && a.markedAt !== null ? [Date.parse(a.markedAt)] : [];
  });
  const coreDone = rules.coreProjectIds.some((id) => isValidated(input, id));
  const corePlanned = !coreDone && rules.coreProjectIds.some((id) => isPlanned(input, id));
  const coreDate = coreDates.length > 0 ? Math.min(...coreDates) : null;
  const core = new Set(rules.coreProjectIds);
  const groups = [...new Set(rules.groupProjectIds)].filter((id) => !core.has(id));

  const current =
    coreDate === null
      ? 0
      : groups.filter((id) => {
          const a = input.achievements.get(id);
          return a?.validated && a.markedAt !== null && Date.parse(a.markedAt) > coreDate;
        }).length;
  const planned =
    coreDone || corePlanned ? groups.filter((id) => isPlanned(input, id)).length : 0;
  return { current, projected: current + planned, coreDone, corePlanned };
}

export function titleProgress(title: RncpTitle, rules: RncpRules, input: RncpInput): TitleProgress {
  const piscines = new Map(rules.piscines.map((p) => [p.id, p]));
  const proIds = [...new Set(rules.professionalExperienceIds)];
  const pro = proIds.filter((id) => isValidated(input, id)).length;
  const proPlanned = proIds.filter((id) => isPlanned(input, id)).length;
  const group = groupProjects(input, rules);

  const requirements = [
    requirement("Niveau", input.level, Math.max(input.level, input.projectedLevel), title.requiredLevel),
    requirement("Événements", input.events, input.events, title.requiredEvents),
    requirement(
      "Expériences professionnelles",
      pro,
      pro + proPlanned,
      title.requiredProfessionalExperiences,
    ),
    requirement("Tronc commun terminé", Number(group.coreDone), Number(group.coreDone || group.corePlanned), 1),
    requirement("Projets de groupe après le tronc commun", group.current, group.projected, rules.requiredGroupProjects),
  ];

  const options = [
    ...title.options.map((o) => optionProgress(input, piscines, o, true)),
    optionProgress(input, piscines, title.suite, false),
  ];

  const complete = requirements.every((r) => r.met) && options.every((o) => o.met);
  const completeWithPlan =
    !complete &&
    requirements.every((r) => r.met || r.metWithPlan) &&
    options.every((o) => o.met || o.metWithPlan);

  return { title, requirements, options, complete, completeWithPlan };
}
