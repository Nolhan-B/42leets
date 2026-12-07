import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import {
  getLevelThresholds,
  getPlannableProjects,
} from "@/infra/catalog/static-catalog";
import { profileForPage } from "@/server/profile";
import { currentUser } from "@/server/session";
import { PageTitle } from "../_components/ui";
import { Calculator } from "./calculator";

export const metadata: Metadata = {
  title: "Calculateur d'XP · 42leets",
  description:
    "Calcule le niveau que tu atteindras après tes prochains projets 42.",
};

/** Niveau et projets validés de l'étudiant connecté, s'il l'est. */
async function connectedStudent() {
  const user = await currentUser();
  if (!user) return null;
  try {
    const { student } = await profileForPage(user, "/calculator");
    return {
      level: student.level,
      validatedProjectIds: student.projects
        .filter((p) => p.validated)
        .map((p) => p.projectId),
    };
  } catch (error) {
    // Redirection de Next (session révoquée) : on la laisse passer.
    unstable_rethrow(error);
    // API indisponible : le calculateur reste utilisable sans pré-remplissage.
    console.error("[calculator] profil indisponible", error);
    return null;
  }
}

export default function CalculatorPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pt-10 md:px-8 md:pt-16">
      <PageTitle kicker="(XP) Projette ton niveau">
        Calcula<span className="text-grain">teur</span>
      </PageTitle>
      <p className="max-w-2xl text-lg">
        Pars de ton niveau, empile tes prochains projets avec la note visée et
        le bonus coalition : tu vois le niveau atteint après chacun.
      </p>
      <Suspense
        fallback={
          <Calculator
            thresholds={getLevelThresholds()}
            projects={getPlannableProjects()}
            student={null}
          />
        }
      >
        <ConnectedCalculator />
      </Suspense>
    </main>
  );
}

async function ConnectedCalculator() {
  const student = await connectedStudent();
  return (
    <Calculator
      thresholds={getLevelThresholds()}
      projects={getPlannableProjects()}
      student={student}
    />
  );
}
