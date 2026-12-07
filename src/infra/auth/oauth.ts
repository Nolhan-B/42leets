import { FortyTwo, generateState } from "arctic";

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

export async function exchangeCode(config: OAuthConfig, code: string): Promise<OAuthTokens> {
  const provider = new FortyTwo(config.clientId, config.clientSecret, config.redirectUri);
  const tokens = await provider.validateAuthorizationCode(code);
  return {
    accessToken: tokens.accessToken(),
    refreshToken: tokens.hasRefreshToken() ? tokens.refreshToken() : null,
    expiresAt: tokens.accessTokenExpiresAt().getTime(),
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
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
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
  const data = (await response.json()) as Record<string, unknown>;
  if (typeof data.access_token !== "string" || typeof data.expires_in !== "number") {
    throw new Error("Réponse de refresh inattendue");
  }
  return {
    accessToken: data.access_token,
    refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : refreshToken,
    expiresAt: now() + data.expires_in * 1000,
  };
}
