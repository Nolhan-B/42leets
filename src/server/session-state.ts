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
const INTERNAL_ORIGIN = "http://internal.invalid";

export function safeNextPath(value: string | null, fallback = "/dashboard"): string {
  // Le navigateur supprime tabulations et retours à la ligne avant de lire
  // une URL : "/\t/evil.com" deviendrait "//evil.com". On refuse tout
  // caractère de contrôle, puis on vérifie l'origine une fois l'URL résolue.
  if (!value || !value.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(value)) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(value, INTERNAL_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== INTERNAL_ORIGIN || value.startsWith("//")) {
    return fallback;
  }
  return url.pathname + url.search + url.hash;
}

/**
 * Un refresh refusé par l'intra (400/401, token déjà utilisé ou révoqué)
 * impose de se reconnecter ; une panne réseau ou un 5xx, non.
 */
export function shouldDestroySessionAfterRefreshFailure(status: number | null): boolean {
  return status === 400 || status === 401;
}
