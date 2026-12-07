import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-4xl font-bold">42leets</h1>
      <p className="text-lg opacity-70">
        Statistiques et outils pour les étudiants 42 : calcul d&apos;XP,
        progression RNCP et bientôt tes stats et ton rang sur chaque projet.
      </p>
      <Link
        href="/calculator"
        className="w-fit rounded-lg bg-foreground px-5 py-3 font-medium text-background hover:opacity-90"
      >
        Ouvrir le calculateur
      </Link>
    </main>
  );
}
