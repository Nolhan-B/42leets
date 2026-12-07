import type { Metadata } from "next";
import { getLevelThresholds, getXpProjects } from "@/infra/catalog/static-catalog";
import { Calculator } from "./calculator";

export const metadata: Metadata = {
  title: "Calculateur d'XP · 42leets",
  description: "Calcule le niveau que tu atteindras après tes prochains projets 42.",
};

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
      <Calculator thresholds={getLevelThresholds()} projects={getXpProjects()} />
    </main>
  );
}
