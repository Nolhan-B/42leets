import type { Metadata } from "next";
import { Suspense } from "react";
import type { Achievement } from "@/domain/rncp/rncp";
import {
  getRncpRules,
  getRncpTitles,
  RNCP_RULES_CHECKED_AT,
} from "@/infra/catalog/rncp-catalog";
import {
  getLevelThresholds,
  getPlannableProjects,
  getProjectNames,
} from "@/infra/catalog/static-catalog";
import { profileForPage } from "@/server/profile";
import { requireUser } from "@/server/session";
import { formatDate } from "../_components/format";
import { PageTitle } from "../_components/ui";
import { RncpPlanner } from "./rncp-planner";

export const metadata: Metadata = {
  title: "RNCP · 42leets",
  description: "Ta progression vers les titres RNCP 6 et 7 de 42.",
};

export default function RncpPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pt-10 md:px-8 md:pt-16">
      <PageTitle kicker="(RNCP) Titres 6 et 7">
        Titres <span className="text-grain">RNCP</span>
      </PageTitle>
      <header>
        <p className="max-w-2xl text-lg">
          Où tu en es pour chaque titre, et ce qui manque. Règles vérifiées le{" "}
          {formatDate(RNCP_RULES_CHECKED_AT)} : en cas de doute, l&apos;intra
          fait foi.
        </p>
      </header>
      <Suspense
        fallback={
          <p className="label text-muted">Chargement de ta progression…</p>
        }
      >
        <Planner />
      </Suspense>
    </main>
  );
}

async function Planner() {
  const session = await requireUser("/rncp");
  const { student, rncpEvents } = await profileForPage(session, "/rncp");
  const achievements: [number, Achievement][] = student.projects.map((p) => [
    p.projectId,
    { validated: p.validated, finalMark: p.finalMark, markedAt: p.markedAt },
  ]);
  return (
    <RncpPlanner
      titles={getRncpTitles()}
      rules={getRncpRules()}
      thresholds={getLevelThresholds()}
      projects={getPlannableProjects()}
      projectNames={getProjectNames()}
      student={{ level: student.level, events: rncpEvents, achievements }}
    />
  );
}
