import "server-only";

import { getIronSession, type IronSession } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { OAuthTokens } from "@/infra/auth/oauth";
import { FortyTwoApiClient } from "@/infra/forty-two/api-client";
import { FortyTwoApiGateway } from "@/infra/forty-two/gateway";
import { isAuthConfigured, sessionPassword } from "./config";
import {
  type AuthenticatedSession,
  type SessionData,
  sessionState,
} from "./session-state";

export type { AuthenticatedSession, SessionData } from "./session-state";
export { safeNextPath } from "./session-state";

/** 2 req/s maximum côté API 42 : on espace les requêtes d'un même chargement. */
const API_MIN_INTERVAL_MS = 500;
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export async function getSession(): Promise<IronSession<SessionData>> {
  return getIronSession<SessionData>(await cookies(), {
    password: sessionPassword(),
    cookieName: "42leets_session",
    ttl: SESSION_MAX_AGE_SECONDS,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  });
}

export function applyTokens(session: IronSession<SessionData>, tokens: OAuthTokens): void {
  session.accessToken = tokens.accessToken;
  session.refreshToken = tokens.refreshToken;
  session.expiresAt = tokens.expiresAt;
}

/** Utilisateur connecté, sans redirection (en-tête, pages publiques). */
export async function currentUser(): Promise<AuthenticatedSession | null> {
  // Toujours évalué à la requête : sans cela, quand le .env est absent au
  // build, le résultat « non connecté » serait figé dans le HTML statique.
  await connection();
  if (!isAuthConfigured()) return null;
  const state = sessionState(await getSession(), Date.now());
  return state.status === "active" ? state.session : null;
}

/**
 * Pour une page réservée aux connectés. Les cookies ne s'écrivent pas pendant
 * le rendu d'un Server Component : le refresh passe par une route dédiée.
 */
export async function requireUser(path: string): Promise<AuthenticatedSession> {
  await connection();
  if (!isAuthConfigured()) redirect("/?error=config");
  const state = sessionState(await getSession(), Date.now());
  const next = encodeURIComponent(path);
  if (state.status === "expired") redirect(`/api/auth/refresh?next=${next}`);
  if (state.status === "anonymous") redirect(`/api/auth/login?next=${next}`);
  return state.session;
}

export function gatewayFor(session: AuthenticatedSession): FortyTwoApiGateway {
  return new FortyTwoApiGateway(
    new FortyTwoApiClient(session.accessToken, { minIntervalMs: API_MIN_INTERVAL_MS }),
  );
}
