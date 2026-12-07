import Link from "next/link";
import { Suspense } from "react";
import { LoginError } from "./login-error";

const FEATURES = [
  {
    href: "/dashboard",
    title: "Mes stats",
    text: "Niveau, blackhole, présence au campus, évaluations et courbe de progression.",
  },
  {
    href: "/dashboard",
    title: "Ton rang par projet",
    text: "Combien d'étudiants de ton campus et du monde ont validé chaque projet avant toi.",
  },
  {
    href: "/calculator",
    title: "Calculateur d'XP",
    text: "Le niveau que tu atteindras après tes prochains projets, note et bonus compris.",
  },
  {
    href: "/rncp",
    title: "Titres RNCP",
    text: "Ce qui te manque pour les titres RNCP 6 et 7, avec la simulation de ton plan.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-16">
      <Suspense fallback={null}>
        <LoginError />
      </Suspense>
      <section className="flex flex-col gap-6">
        <h1 className="text-4xl font-bold">42leets</h1>
        <p className="max-w-2xl text-lg opacity-70">
          Tes stats 42 au même endroit : progression, présence, évaluations,
          rang sur chaque projet et planification RNCP.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href="/api/auth/login"
            className="rounded-lg bg-foreground px-5 py-3 font-medium text-background hover:opacity-90"
          >
            Se connecter avec 42
          </a>
          <Link
            href="/calculator"
            className="rounded-lg border border-foreground/15 px-5 py-3 font-medium hover:bg-foreground/5"
          >
            Calculateur sans connexion
          </Link>
        </div>
      </section>
      <ul className="grid gap-4 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <li key={f.title}>
            <Link
              href={f.href}
              className="flex h-full flex-col gap-2 rounded-lg border border-foreground/15 p-5 hover:bg-foreground/5"
            >
              <span className="font-semibold">{f.title}</span>
              <span className="text-sm opacity-70">{f.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm opacity-60">
        Accès en lecture seule (scope « public ») : 42leets ne modifie rien sur
        ton intra et ne revend aucune donnée.
      </p>
    </main>
  );
}
