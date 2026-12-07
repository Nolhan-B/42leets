/**
 * Une étape d'un rang : un projet imposé, ou un choix entre plusieurs
 * (un seul suffit). Chaque option liste les ids équivalents (ancienne et
 * nouvelle version du même projet).
 */
export interface RankStep {
  options: { name: string; projectIds: number[] }[];
}

export interface Rank {
  rank: number;
  steps: RankStep[];
}

export interface NextStep {
  /** Options de l'étape (une seule si le projet est imposé). */
  options: { name: string; projectId: number; experience: number; inProgress: boolean }[];
}

export interface NextProjects {
  /** Rang en cours ; null si le tronc commun est terminé. */
  currentRank: number | null;
  /** Étapes restantes du rang en cours, à faire pour débloquer le suivant. */
  remaining: NextStep[];
  /** Étapes déjà faites dans ce rang. */
  doneCount: number;
  stepCount: number;
}

/**
 * Le tronc commun s'ouvre rang par rang : le rang N+1 est accessible quand
 * toutes les étapes du rang N sont validées. Le rang en cours est le premier
 * qui n'est pas terminé.
 */
export function nextProjects(
  ranks: readonly Rank[],
  validatedIds: ReadonlySet<number>,
  inProgressIds: ReadonlySet<number>,
  experienceOf: (projectId: number) => number,
): NextProjects {
  const stepDone = (step: RankStep) =>
    step.options.some((o) => o.projectIds.some((id) => validatedIds.has(id)));

  const sorted = [...ranks].sort((a, b) => a.rank - b.rank);
  const current = sorted.find((r) => !r.steps.every(stepDone));
  if (!current) return { currentRank: null, remaining: [], doneCount: 0, stepCount: 0 };

  const remaining = current.steps
    .filter((step) => !stepDone(step))
    .map((step) => ({
      options: step.options.map((o) => {
        // L'id affiché est celui en cours s'il y en a un, sinon le premier (version actuelle).
        const projectId = o.projectIds.find((id) => inProgressIds.has(id)) ?? o.projectIds[0];
        return {
          name: o.name,
          projectId,
          experience: experienceOf(projectId),
          inProgress: inProgressIds.has(projectId),
        };
      }),
    }));

  return {
    currentRank: current.rank,
    remaining,
    doneCount: current.steps.length - remaining.length,
    stepCount: current.steps.length,
  };
}
