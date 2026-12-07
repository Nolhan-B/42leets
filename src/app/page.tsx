import Link from "next/link";
import { Suspense } from "react";
import { ButtonAnchor, ButtonLink } from "./_components/ui";
import { LoginError } from "./login-error";

const FEATURES = [
  {
    href: "/dashboard",
    title: "Mes stats",
    text: "Niveau, blackhole, heatmap de présence, évaluations, vitesse sur chaque projet.",
  },
  {
    href: "/compare",
    title: "Comparer",
    text: "Tes stats à côté de celles d'un pote, et vos projets en commun.",
  },
  {
    href: "/calculator",
    title: "Calculateur",
    text: "Le niveau atteint après tes prochains projets, note et bonus compris.",
  },
  {
    href: "/rncp",
    title: "RNCP",
    text: "Ce qui te manque pour les titres RNCP 6 et 7, avec ton plan simulé.",
  },
];

const pad = (n: number) => String(n).padStart(2, "0");

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-4 pt-10 md:px-8 md:pt-16">
      <Suspense fallback={null}>
        <LoginError />
      </Suspense>

      <section className="flex flex-col gap-8">
        <p className="label">(00) Stats et outils pour les étudiants 42</p>
        <h1 className="font-display text-[22vw] md:text-[13rem]">
          Tes stats
          <br />
          <span className="text-grain">42</span>
        </h1>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <p className="max-w-xl text-lg md:text-xl">
            Progression, présence, évaluations, comparaison avec tes potes et
            planification RNCP, au même endroit.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonAnchor href="/api/auth/login">Connexion avec 42 ↗</ButtonAnchor>
            <ButtonLink href="/calculator" variant="ghost">
              Calculateur sans compte
            </ButtonLink>
          </div>
        </div>
      </section>

      <ul className="border-b border-ink">
        {FEATURES.map((f, i) => (
          <li key={f.title} className="border-t border-ink">
            <Link
              href={f.href}
              className="group relative grid grid-cols-[2.5rem_1fr] items-center gap-2 overflow-hidden py-5 md:grid-cols-[4rem_1fr_minmax(0,22rem)] md:py-6"
            >
              <span className="absolute inset-0 origin-bottom scale-y-0 grain-bg transition-transform duration-500 ease-expo group-hover:scale-y-100" />
              <span className="relative label group-hover:text-on-grain">{pad(i + 1)}</span>
              <span className="relative font-display text-5xl transition-transform duration-500 ease-expo group-hover:translate-x-3 group-hover:text-on-grain md:text-7xl">
                {f.title}
              </span>
              <span className="relative col-span-2 text-sm group-hover:text-on-grain md:col-span-1 md:text-base">
                {f.text}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="label text-muted">
        Accès en lecture seule (scope « public ») : rien n&apos;est modifié sur ton
        intra, rien n&apos;est revendu.
      </p>
    </main>
  );
}
