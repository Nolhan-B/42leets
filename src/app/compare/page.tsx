import type { Metadata } from "next";
import { Suspense } from "react";
import { normalizeLogin } from "@/application/load-peer";
import { peerForPage, profileForPage } from "@/server/profile";
import { requireUser } from "@/server/session";
import { PageTitle } from "../_components/ui";
import { CompareView } from "./compare-view";

export const metadata: Metadata = {
  title: "Comparer · 42leets",
  description: "Tes stats 42 à côté de celles d'un pote.",
};

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pt-10 md:px-8 md:pt-16">
      <PageTitle kicker="(VS) Toi contre un pote">
        Compa<span className="text-grain">rer</span>
      </PageTitle>
      <Suspense fallback={<p className="label text-muted">Chargement…</p>}>
        <Comparison searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Comparison({ searchParams }: Pick<PageProps<"/compare">, "searchParams">) {
  const raw = (await searchParams).login;
  const input = typeof raw === "string" ? raw : "";
  const login = input ? normalizeLogin(input) : null;
  const path = login ? `/compare?login=${login}` : "/compare";
  const session = await requireUser(path);

  const form = (
    <form action="/compare" method="get" className="flex flex-wrap items-end gap-4">
      <label className="flex min-w-64 flex-1 flex-col gap-2">
        <span className="label">Login de ton pote</span>
        <input
          name="login"
          defaultValue={input}
          required
          maxLength={20}
          autoComplete="off"
          spellCheck={false}
          placeholder="login"
          className="field py-2 font-display text-4xl placeholder:text-muted/40 md:text-5xl"
        />
      </label>
      <button
        type="submit"
        className="label bg-ink px-5 py-3 text-paper transition-colors hover:grain-bg hover:text-on-grain"
      >
        Comparer →
      </button>
    </form>
  );

  const message = (text: string) => (
    <>
      {form}
      <p className="border-t border-ink pt-4 font-mono text-sm text-muted">{text}</p>
    </>
  );

  if (!input)
    return message("Entre le login intra d'un étudiant pour voir ses stats à côté des tiennes.");
  if (!login)
    return message("Ce login n'existe pas : lettres minuscules, chiffres et tirets uniquement.");
  if (login === session.login) return message("C'est toi. Choisis quelqu'un d'autre.");

  const [me, result] = await Promise.all([
    profileForPage(session, path),
    peerForPage(session, login, path),
  ]);
  if (result.status === "not_found") return message(`Aucun étudiant « ${login} » sur l'intra.`);

  return (
    <>
      {form}
      <CompareView me={me} peer={result.peer} now={new Date()} />
    </>
  );
}
