"use client";

import { useSearchParams } from "next/navigation";

const MESSAGES: Record<string, string> = {
  login: "La connexion avec 42 a échoué. Réessaie ; si ça continue, l'intra est peut-être indisponible.",
  intra: "L'intra 42 ne répond pas pour le moment. Réessaie dans quelques minutes.",
  config: "La connexion avec 42 n'est pas configurée sur ce serveur (voir .env.example).",
};

/** Message affiché au retour d'une connexion qui a échoué (?error=…). */
export function LoginError() {
  const params = useSearchParams();
  const message = MESSAGES[params.get("error") ?? ""];
  if (!message) return null;
  return (
    <p role="alert" className="grain-bg px-4 py-3 font-mono text-sm text-on-grain">
      ⚠ {message}
    </p>
  );
}
