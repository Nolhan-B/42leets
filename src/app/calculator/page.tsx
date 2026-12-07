import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { getLevelThresholds, getXpProjects } from "@/infra/catalog/static-catalog";
import { profileForPage } from "@/server/profile";
import { currentUser } from "@/server/session";
import { Calculator } from "./calculator";

export const metadata: Metadata = {
  title: "Calculateur d'XP · 42leets",
  description: "Calcule le niveau que tu atteindras après tes prochains projets 42.",
};

/** Niveau et projets validés de l'étudiant connecté, s'il l'est. */
async function connectedStudent() {
  const user = await currentUser();
  if (!user) return null;
  try {
    const { student } = await profileForPage(user, "/calculator");
    return {
      level: student.level,
      validatedProjectIds: student.projects.filter((p) => p.validated).map((p) => p.projectId),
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
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">Calculateur d&apos;XP</h1>
        <p className="opacity-70">
          Indique ton niveau actuel, ajoute tes prochains projets et la note
          visée : tu vois le niveau atteint après chacun.
        </p>
      </header>
      <Suspense
        fallback={
          <Calculator thresholds={getLevelThresholds()} projects={getXpProjects()} student={null} />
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
    <Calculator thresholds={getLevelThresholds()} projects={getXpProjects()} student={student} />
  );
}
