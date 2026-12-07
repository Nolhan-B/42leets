// Règles de session pures, sans dépendance à Next : testables directement.

/** Contenu du cookie de session, chiffré et signé par iron-session. */
export interface SessionData {
  userId?: number;
  login?: string;
  imageUrl?: string | null;
  accessToken?: string;
  refreshToken?: string | null;
  expiresAt?: number;
}

export interface AuthenticatedSession {
  userId: number;
  login: string;
  imageUrl: string | null;
  accessToken: string;
}

/** Marge avant expiration pour ne pas lancer une requête avec un token mourant. */
const EXPIRY_MARGIN_MS = 60_000;

export type SessionState =
  | { status: "anonymous" }
  | { status: "expired" }
  | { status: "active"; session: AuthenticatedSession };

export function sessionState(data: SessionData, now: number): SessionState {
  if (data.userId === undefined || !data.login || !data.accessToken) {
    return { status: "anonymous" };
  }
  if (data.expiresAt === undefined || data.expiresAt - EXPIRY_MARGIN_MS <= now) {
    return data.refreshToken ? { status: "expired" } : { status: "anonymous" };
  }
  return {
    status: "active",
    session: {
      userId: data.userId,
      login: data.login,
      imageUrl: data.imageUrl ?? null,
      accessToken: data.accessToken,
    },
  };
}

/** N'accepte qu'un chemin interne, pour éviter une redirection ouverte. */
export function safeNextPath(value: string | null, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}
