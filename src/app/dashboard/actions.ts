"use server";

import { redirect } from "next/navigation";
import { loadProfile } from "@/application/load-profile";
import { cache } from "@/server/config";
import { sessionForMutation } from "@/server/profile";
import { gatewayFor } from "@/server/session";

/** Pas plus d'un rafraîchissement par minute : chacun coûte ~10 requêtes. */
const MIN_REFRESH_INTERVAL_MS = 60_000;

/** Bouton « Rafraîchir » : relit l'API en ignorant le cache du profil. */
export async function refreshProfile(): Promise<void> {
  const session = await sessionForMutation();
  if (!session) redirect("/api/auth/login?next=%2Fdashboard");
  const gateway = gatewayFor(session);
  const now = new Date();
  const current = await loadProfile(gateway, cache(), session.userId, { now });
  if (now.getTime() - Date.parse(current.fetchedAt) >= MIN_REFRESH_INTERVAL_MS) {
    await loadProfile(gateway, cache(), session.userId, { refresh: true, now });
  }
  redirect("/dashboard");
}
