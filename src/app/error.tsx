"use client";

import { useEffect } from "react";

/** Erreur non prévue, le plus souvent l'API 42 indisponible ou saturée. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-bold">Impossible de charger la page</h1>
      <p className="opacity-70">
        L&apos;API de l&apos;intra 42 ne répond pas ou limite les requêtes pour le
        moment. Réessaie dans une minute.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="w-fit rounded-lg bg-foreground px-4 py-2 font-medium text-background hover:opacity-90"
      >
        Réessayer
      </button>
    </main>
  );
}
