"use client";

import { useState } from "react";
import type { ProjectRanks } from "@/application/get-project-rank";
import type { ProjectRank } from "@/domain/rank/rank";
import { formatDecimal } from "../_components/format";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; ranks: ProjectRanks }
  | { status: "error"; message: string };

// Une seule requête de rang à la fois : ménage le quota de l'API 42 et évite
// que plusieurs refresh du token partent en même temps (un refresh token ne
// sert qu'une fois : le second serait refusé et déconnecterait l'étudiant).
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

/** Rang calculé à la demande : chaque calcul coûte des requêtes à l'API 42. */
export function RankCell({ projectId, projectName }: { projectId: number; projectName: string }) {
  const [state, setState] = useState<State>({ status: "idle" });

  const load = async () => {
    setState({ status: "loading" });
    try {
      const { response, body } = await enqueue(async () => {
        const response = await fetch(`/api/rank?projectId=${projectId}`);
        return { response, body: await response.json() };
      });
      if (!response.ok) {
        setState({ status: "error", message: body.error ?? "Erreur" });
        return;
      }
      setState({ status: "done", ranks: body as ProjectRanks });
    } catch {
      setState({ status: "error", message: "Réseau indisponible" });
    }
  };

  if (state.status === "done") {
    return (
      <span className="flex flex-col gap-0.5 text-sm">
        {state.ranks.campus && <RankLine label="Campus" rank={state.ranks.campus} />}
        <RankLine label="Monde" rank={state.ranks.world} />
      </span>
    );
  }

  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        onClick={load}
        disabled={state.status === "loading"}
        aria-label={`Calculer mon rang sur ${projectName}`}
        className="rounded border border-foreground/15 px-2 py-1 text-sm hover:bg-foreground/5 disabled:opacity-50"
      >
        {state.status === "loading" ? "Calcul…" : "Mon rang"}
      </button>
      {state.status === "error" && (
        <span className="text-sm opacity-70" role="alert">
          {state.message}
        </span>
      )}
    </span>
  );
}

function RankLine({ label, rank }: { label: string; rank: ProjectRank }) {
  return (
    <span>
      <span className="opacity-60">{label} </span>
      <span className="font-semibold tabular-nums">≈ #{rank.rank.toLocaleString("fr-FR")}</span>
      <span className="opacity-60">
        {" "}
        / {rank.total.toLocaleString("fr-FR")} (top {formatDecimal(rank.topPercent)} %)
      </span>
    </span>
  );
}
