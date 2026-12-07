import type { Metadata } from "next";
import { Suspense } from "react";
import type { Achievement } from "@/domain/rncp/rncp";
import { getRncpRules, getRncpTitles, RNCP_RULES_CHECKED_AT } from "@/infra/catalog/rncp-catalog";
import { getLevelThresholds, getProjectNames, getXpProjects } from "@/infra/catalog/static-catalog";
import { profileForPage } from "@/server/profile";
import { requireUser } from "@/server/session";
import { formatDate } from "../_components/format";
import { RncpPlanner } from "./rncp-planner";

export const metadata: Metadata = {
  title: "RNCP · 42leets",
  description: "Ta progression vers les titres RNCP 6 et 7 de 42.",
};

export default function RncpPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Titres RNCP</h1>
        <p className="opacity-70">
          Où tu en es pour chaque titre, et ce qui manque. Règles vérifiées le{" "}
          {formatDate(RNCP_RULES_CHECKED_AT)} : en cas de doute, l&apos;intra fait foi.
        </p>
      </header>
      <Suspense fallback={<p className="opacity-60">Chargement de ta progression…</p>}>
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
      projects={getXpProjects()}
      projectNames={getProjectNames()}
      student={{ level: student.level, events: rncpEvents, achievements }}
    />
  );
}
