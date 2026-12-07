"use client";

import { useEffect } from "react";
import { Button } from "./_components/ui";

/** Erreur non prévue, le plus souvent l'API 42 indisponible ou saturée. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pt-16 md:px-8">
      <p className="label">(Erreur) API 42</p>
      <h1 className="font-display text-7xl md:text-9xl">
        Intra <span className="text-grain">K.O.</span>
      </h1>
      <p className="max-w-xl text-lg">
        L&apos;API de l&apos;intra ne répond pas ou limite les requêtes pour le
        moment. Réessaie dans une minute.
      </p>
      <Button type="button" onClick={() => retry()} className="w-fit">
        Réessayer
      </Button>
    </main>
  );
}
