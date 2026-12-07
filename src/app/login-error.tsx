"use client";

import { useSearchParams } from "next/navigation";

/** Message affiché au retour d'une connexion 42 qui a échoué (?error=login). */
export function LoginError() {
  const params = useSearchParams();
  if (params.get("error") !== "login") return null;
  return (
    <p role="alert" className="rounded-lg border border-foreground/20 px-4 py-3 text-sm">
      ⚠ La connexion avec 42 a échoué. Réessaie ; si ça continue, l&apos;intra est
      peut-être indisponible.
    </p>
  );
}
