import "server-only";

import { redirect } from "next/navigation";
import { loadPeer, type PeerResult } from "@/application/load-peer";
import { loadProfile, type Profile } from "@/application/load-profile";
import { RefreshError, refreshTokens } from "@/infra/auth/oauth";
import { FortyTwoUnauthorizedError } from "@/infra/forty-two/api-client";
import { cache, oauthConfig } from "./config";
import {
  type AuthenticatedSession,
  applyTokens,
  gatewayFor,
  getSession,
} from "./session";
import { sessionState, shouldDestroySessionAfterRefreshFailure } from "./session-state";

/**
 * Profil de l'étudiant connecté pour une page. Un token révoqué côté intra
 * renvoie vers la connexion plutôt que d'afficher une erreur.
 */
export async function profileForPage(
  session: AuthenticatedSession,
  path: string,
  options: { refresh?: boolean } = {},
): Promise<Profile> {
  try {
    return await loadProfile(gatewayFor(session), cache(), session.userId, {
      refresh: options.refresh,
      now: new Date(),
    });
  } catch (error) {
    if (error instanceof FortyTwoUnauthorizedError) {
      redirect(`/api/auth/login?next=${encodeURIComponent(path)}`);
    }
    throw error;
  }
}

/** Un autre étudiant pour la comparaison ; même gestion du token révoqué. */
export async function peerForPage(
  session: AuthenticatedSession,
  login: string,
  path: string,
): Promise<PeerResult> {
  try {
    return await loadPeer(gatewayFor(session), cache(), login, { now: new Date() });
  } catch (error) {
    if (error instanceof FortyTwoUnauthorizedError) {
      redirect(`/api/auth/login?next=${encodeURIComponent(path)}`);
    }
    throw error;
  }
}

/**
 * Session pour une route API ou une Server Action : là, les cookies sont
 * modifiables, donc un token expiré est renouvelé sur place.
 */
export async function sessionForMutation(): Promise<AuthenticatedSession | null> {
  const session = await getSession();
  const state = sessionState(session, Date.now());
  if (state.status === "active") return state.session;
  if (state.status === "anonymous" || !session.refreshToken) return null;

  try {
    applyTokens(session, await refreshTokens(oauthConfig(), session.refreshToken));
    await session.save();
  } catch (error) {
    // Sur une panne passagère, on garde la session : l'appel suivant réessaiera.
    if (error instanceof RefreshError && !shouldDestroySessionAfterRefreshFailure(error.status)) {
      return null;
    }
    session.destroy();
    return null;
  }
  const refreshed = sessionState(session, Date.now());
  return refreshed.status === "active" ? refreshed.session : null;
}
