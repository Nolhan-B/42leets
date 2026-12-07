import { describe, expect, it } from "vitest";
import { FakeFetch, type Responder } from "../testing/fake-fetch";
import { exchangeCode, refreshTokens, type OAuthConfig } from "./oauth";

const config: OAuthConfig = {
  clientId: "my-id",
  clientSecret: "my-secret",
  redirectUri: "https://app.test/callback",
};
const NOW = 1_800_000_000_000;

function run(reply: Responder, refreshToken = "old-refresh") {
  const fake = new FakeFetch([reply]);
  return { fake, result: refreshTokens(config, refreshToken, fake.fetch, () => NOW) };
}

describe("refreshTokens", () => {
  it("poste un corps form-urlencoded vers l'endpoint OAuth de 42", async () => {
    const { fake, result } = run({
      body: { access_token: "new", refresh_token: "new-refresh", expires_in: 7200 },
    });
    await result;
    const call = fake.calls[0];
    expect(call.method).toBe("POST");
    expect(call.url.href).toBe("https://api.intra.42.fr/oauth/token");
    expect(call.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(call.body ?? "");
    expect(Object.fromEntries(body)).toEqual({
      grant_type: "refresh_token",
      refresh_token: "old-refresh",
      client_id: "my-id",
      client_secret: "my-secret",
    });
  });

  it("calcule expiresAt à partir de l'horloge injectée", async () => {
    const { result } = run({ body: { access_token: "a", refresh_token: "r", expires_in: 7200 } });
    expect((await result).expiresAt).toBe(NOW + 7_200_000);
  });

  it("renvoie les nouveaux tokens", async () => {
    const { result } = run({ body: { access_token: "new", refresh_token: "new-refresh", expires_in: 60 } });
    expect(await result).toEqual({ accessToken: "new", refreshToken: "new-refresh", expiresAt: NOW + 60_000 });
  });

  it("conserve l'ancien refresh_token s'il est absent de la réponse", async () => {
    const { result } = run({ body: { access_token: "new", expires_in: 60 } });
    expect((await result).refreshToken).toBe("old-refresh");
  });

  it("lève une erreur quand le statut n'est pas ok", async () => {
    const { result } = run({ status: 400, body: { error: "invalid_grant" } });
    await expect(result).rejects.toThrow(/400/);
  });

  it("lève une erreur sans access_token", async () => {
    const { result } = run({ body: { expires_in: 60 } });
    await expect(result).rejects.toThrow(/inattendue/);
  });

  it("lève une erreur sans expires_in numérique", async () => {
    const { result } = run({ body: { access_token: "a", expires_in: "7200" } });
    await expect(result).rejects.toThrow(/inattendue/);
  });

  it("lève une RefreshError sans statut quand l'intra ne répond pas", async () => {
    const failingFetch = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(refreshTokens(config, "r", failingFetch)).rejects.toMatchObject({
      name: "RefreshError",
      status: null,
    });
  });
});

describe("exchangeCode", () => {
  function exchange(reply: Responder) {
    const fake = new FakeFetch([reply]);
    return { fake, result: exchangeCode(config, "the-code", fake.fetch, () => NOW) };
  }

  it("poste le code et les identifiants de l'app vers l'endpoint OAuth de 42", async () => {
    const { fake, result } = exchange({
      body: { access_token: "a", refresh_token: "r", expires_in: 7200 },
    });
    await result;
    const call = fake.calls[0];
    expect(call.method).toBe("POST");
    expect(call.url.href).toBe("https://api.intra.42.fr/oauth/token");
    expect(Object.fromEntries(new URLSearchParams(call.body ?? ""))).toEqual({
      grant_type: "authorization_code",
      code: "the-code",
      redirect_uri: "https://app.test/callback",
      client_id: "my-id",
      client_secret: "my-secret",
    });
  });

  it("renvoie les tokens avec l'expiration calculée", async () => {
    const { result } = exchange({ body: { access_token: "a", refresh_token: "r", expires_in: 60 } });
    expect(await result).toEqual({ accessToken: "a", refreshToken: "r", expiresAt: NOW + 60_000 });
  });

  it("met refreshToken à null quand l'intra n'en donne pas", async () => {
    const { result } = exchange({ body: { access_token: "a", expires_in: 60 } });
    expect((await result).refreshToken).toBeNull();
  });

  it("lève une CodeExchangeError avec le statut et le début de la réponse", async () => {
    const { result } = exchange({ status: 403, body: { error: "forbidden", padding: "x".repeat(500) } });
    const error = await result.catch((e: unknown) => e);
    expect(error).toMatchObject({ name: "CodeExchangeError", status: 403 });
    expect((error as { detail: string }).detail).toMatch(/^\{"error":"forbidden"/);
    expect((error as { detail: string }).detail).toHaveLength(300);
  });

  it("lève une erreur sans access_token", async () => {
    const { result } = exchange({ body: { expires_in: 60 } });
    await expect(result).rejects.toThrow(/inattendue/);
  });
});
