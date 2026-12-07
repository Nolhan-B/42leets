import { FortyTwo, generateState } from "arctic";
import { USER_AGENT } from "../forty-two/api-client";

const TOKEN_URL = "https://api.intra.42.fr/oauth/token";
const SCOPES = ["public"];

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken: string | null;
  /** Expiration du token d'accès, en millisecondes depuis l'epoch. */
  expiresAt: number;
}

/** Échec du refresh ; `status` est null si l'intra n'a pas répondu. */
export class RefreshError extends Error {
  constructor(readonly status: number | null) {
    super(status === null ? "Refresh impossible : intra injoignable" : `Refresh du token refusé (${status})`);
    this.name = "RefreshError";
  }
}

export function createAuthorization(config: OAuthConfig): { url: URL; state: string } {
  const provider = new FortyTwo(config.clientId, config.clientSecret, config.redirectUri);
  const state = generateState();
  return { url: provider.createAuthorizationURL(state, SCOPES), state };
}

/** Échec de l'échange du code ; `detail` reprend le début de la réponse de l'intra. */
export class CodeExchangeError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`Échange du code refusé (${status}) : ${detail}`);
    this.name = "CodeExchangeError";
  }
}

/** Requête faite à la main plutôt qu'avec arctic, qui masque le corps des erreurs. */
export async function exchangeCode(
  config: OAuthConfig,
  code: string,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<OAuthTokens> {
  const response = await fetchFn(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new CodeExchangeError(response.status, text.replace(/\s+/g, " ").slice(0, 300));
  }
  return parseTokens((await response.json()) as Record<string, unknown>, null, now);
}

function parseTokens(
  data: Record<string, unknown>,
  previousRefresh: string | null,
  now: () => number,
): OAuthTokens {
  if (typeof data.access_token !== "string" || typeof data.expires_in !== "number") {
    throw new Error("Réponse de token inattendue");
  }
  return {
    accessToken: data.access_token,
    refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : previousRefresh,
    expiresAt: now() + data.expires_in * 1000,
  };
}

/** arctic ne gère pas le refresh pour 42 : requête OAuth2 standard. */
export async function refreshTokens(
  config: OAuthConfig,
  refreshToken: string,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<OAuthTokens> {
  let response: Response;
  try {
    response = await fetchFn(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: config.clientId,
        client_secret: config.clientSecret,
      }),
      cache: "no-store",
    });
  } catch {
    throw new RefreshError(null);
  }
  if (!response.ok) {
    throw new RefreshError(response.status);
  }
  return parseTokens((await response.json()) as Record<string, unknown>, refreshToken, now);
}
