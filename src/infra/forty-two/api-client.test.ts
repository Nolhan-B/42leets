import { describe, expect, it } from "vitest";
import { FakeFetch, type Responder } from "../testing/fake-fetch";
import {
  FORTY_TWO_API_URL,
  FortyTwoApiClient,
  FortyTwoApiError,
  FortyTwoUnauthorizedError,
} from "./api-client";

function setup(replies: Responder[], maxRetries?: number) {
  const fake = new FakeFetch(replies);
  const sleeps: number[] = [];
  const client = new FortyTwoApiClient("tok123", {
    fetch: fake.fetch,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    maxRetries,
  });
  return { fake, sleeps, client };
}

const page = (size: number) => Array.from({ length: size }, (_, i) => ({ i }));

describe("FortyTwoApiClient.get", () => {
  it("envoie le token dans l'en-tête Authorization", async () => {
    const { fake, client } = setup([{ body: { ok: true } }]);
    await client.get("/v2/me");
    expect(fake.calls[0].headers.get("authorization")).toBe("Bearer tok123");
  });

  it("appelle l'URL de base de l'API 42 et renvoie le JSON", async () => {
    const { fake, client } = setup([{ body: { id: 1 } }]);
    expect(await client.get("/v2/me")).toEqual({ id: 1 });
    expect(fake.calls[0].url.origin).toBe(FORTY_TWO_API_URL);
    expect(fake.calls[0].url.pathname).toBe("/v2/me");
  });

  it("transmet les paramètres de query encodés", async () => {
    const { fake, client } = setup([{ body: {} }]);
    await client.get("/v2/x", { "filter[campus]": 12, sort: "-begin_at", flag: true });
    const params = fake.calls[0].url.searchParams;
    expect(params.get("filter[campus]")).toBe("12");
    expect(params.get("sort")).toBe("-begin_at");
    expect(params.get("flag")).toBe("true");
  });

  it("respecte une URL de base personnalisée", async () => {
    const fake = new FakeFetch([{ body: {} }]);
    const client = new FortyTwoApiClient("t", { fetch: fake.fetch, baseUrl: "https://example.test" });
    await client.get("/v2/me");
    expect(fake.calls[0].url.href).toBe("https://example.test/v2/me");
  });
});

describe("FortyTwoApiClient.getAll", () => {
  it("lève FortyTwoApiError (502) quand une page n'est pas une liste", async () => {
    const { client } = setup([{ body: { error: "oups" } }]);
    await expect(client.getAll("/v2/list")).rejects.toMatchObject({ status: 502 });
  });

  it("s'arrête dès qu'une page contient moins de 100 éléments", async () => {
    const { fake, client } = setup([{ body: page(100) }, { body: page(30) }, { body: page(100) }]);
    const items = await client.getAll("/v2/list");
    expect(items).toHaveLength(130);
    expect(fake.calls).toHaveLength(2);
  });

  it("demande des pages de 100 numérotées à partir de 1", async () => {
    const { fake, client } = setup([{ body: page(100) }, { body: page(1) }]);
    await client.getAll("/v2/list", { sort: "id" });
    const params = fake.calls.map((c) => [
      c.url.searchParams.get("page[size]"),
      c.url.searchParams.get("page[number]"),
      c.url.searchParams.get("sort"),
    ]);
    expect(params).toEqual([
      ["100", "1", "id"],
      ["100", "2", "id"],
    ]);
  });

  it("ne fait qu'une requête pour une liste vide", async () => {
    const { fake, client } = setup([{ body: [] }]);
    expect(await client.getAll("/v2/list")).toEqual([]);
    expect(fake.calls).toHaveLength(1);
  });

  it("s'arrête à maxPages même si les pages sont pleines", async () => {
    const { fake, client } = setup([{ body: page(100) }]);
    const items = await client.getAll("/v2/list", {}, 3);
    expect(fake.calls).toHaveLength(3);
    expect(items).toHaveLength(300);
  });

  it("limite à 20 pages par défaut", async () => {
    const { fake, client } = setup([{ body: page(100) }]);
    await client.getAll("/v2/list");
    expect(fake.calls).toHaveLength(20);
  });
});

describe("FortyTwoApiClient.count", () => {
  it("lit l'en-tête X-Total avec une page de taille 1", async () => {
    const { fake, client } = setup([{ body: [], headers: { "X-Total": "1234" } }]);
    expect(await client.count("/v2/list", { a: 1 })).toBe(1234);
    expect(fake.calls[0].url.searchParams.get("page[size]")).toBe("1");
    expect(fake.calls[0].url.searchParams.get("a")).toBe("1");
  });

  it("accepte un total à 0", async () => {
    const { client } = setup([{ headers: { "X-Total": "0" } }]);
    expect(await client.count("/v2/list")).toBe(0);
  });

  it("lève FortyTwoApiError quand X-Total est absent", async () => {
    const { client } = setup([{ body: [] }]);
    await expect(client.count("/v2/list")).rejects.toBeInstanceOf(FortyTwoApiError);
  });

  it("lève FortyTwoApiError (502) quand X-Total est vide", async () => {
    const { client } = setup([{ headers: { "X-Total": "" } }]);
    await expect(client.count("/v2/list")).rejects.toMatchObject({ status: 502 });
  });

  it.each(["abc", "-3", "1.5"])("lève FortyTwoApiError quand X-Total vaut %j", async (value) => {
    const { client } = setup([{ headers: { "X-Total": value } }]);
    await expect(client.count("/v2/list")).rejects.toBeInstanceOf(FortyTwoApiError);
  });
});

describe("FortyTwoApiClient - Retry-After trop long", () => {
  it("abandonne sans attendre quand Retry-After dépasse 10 s", async () => {
    const { client, sleeps } = setup([{ status: 429, headers: { "Retry-After": "3600" } }]);
    await expect(client.get("/v2/me")).rejects.toMatchObject({ status: 429 });
    expect(sleeps).toEqual([]);
  });
});

describe("FortyTwoApiClient - erreurs HTTP", () => {
  it("lève FortyTwoUnauthorizedError sur un 401, sans réessayer", async () => {
    const { fake, client } = setup([{ status: 401 }]);
    const error = await client.get("/v2/me").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FortyTwoUnauthorizedError);
    expect(error).toBeInstanceOf(FortyTwoApiError);
    expect((error as FortyTwoApiError).status).toBe(401);
    expect(fake.calls).toHaveLength(1);
  });

  it("lève FortyTwoApiError avec statut et chemin sur un 500, sans réessayer", async () => {
    const { fake, client } = setup([{ status: 500 }]);
    const error = (await client.get("/v2/me").catch((e: unknown) => e)) as FortyTwoApiError;
    expect(error).toBeInstanceOf(FortyTwoApiError);
    expect(error).not.toBeInstanceOf(FortyTwoUnauthorizedError);
    expect(error.status).toBe(500);
    expect(error.path).toBe("/v2/me");
    expect(fake.calls).toHaveLength(1);
  });

  it("lève FortyTwoApiError sur un 404", async () => {
    const { client } = setup([{ status: 404 }]);
    await expect(client.get("/v2/nope")).rejects.toMatchObject({ status: 404 });
  });
});

describe("FortyTwoApiClient - 429", () => {
  it("réessaie après un 429 puis réussit", async () => {
    const { fake, sleeps, client } = setup([{ status: 429 }, { body: { ok: 1 } }]);
    expect(await client.get("/v2/me")).toEqual({ ok: 1 });
    expect(fake.calls).toHaveLength(2);
    expect(sleeps).toEqual([1000]);
  });

  it("attend Retry-After (en secondes) quand il est fourni", async () => {
    const { sleeps, client } = setup([{ status: 429, headers: { "Retry-After": "3" } }, { body: {} }]);
    await client.get("/v2/me");
    expect(sleeps).toEqual([3000]);
  });

  it("utilise un backoff exponentiel sans Retry-After", async () => {
    const { sleeps, client } = setup([{ status: 429 }, { status: 429 }, { status: 429 }, { body: {} }]);
    await client.get("/v2/me");
    expect(sleeps).toEqual([1000, 2000, 4000]);
  });

  it("retombe sur le backoff quand Retry-After est illisible ou nul", async () => {
    const { sleeps, client } = setup([
      { status: 429, headers: { "Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT" } },
      { status: 429, headers: { "Retry-After": "0" } },
      { body: {} },
    ]);
    await client.get("/v2/me");
    expect(sleeps).toEqual([1000, 2000]);
  });

  it("abandonne avec FortyTwoApiError(429) au-delà de maxRetries", async () => {
    const { fake, sleeps, client } = setup([{ status: 429 }], 2);
    await expect(client.get("/v2/me")).rejects.toMatchObject({ status: 429 });
    expect(fake.calls).toHaveLength(3);
    expect(sleeps).toEqual([1000, 2000]);
  });

  it("n'attend jamais avec maxRetries = 0", async () => {
    const { fake, sleeps, client } = setup([{ status: 429 }], 0);
    await expect(client.get("/v2/me")).rejects.toBeInstanceOf(FortyTwoApiError);
    expect(fake.calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });

  it("réessaie aussi pendant un comptage", async () => {
    const { client } = setup([{ status: 429 }, { headers: { "X-Total": "5" } }]);
    expect(await client.count("/v2/list")).toBe(5);
  });
});

describe("FortyTwoApiClient - espacement des requêtes", () => {
  it("espace les requêtes concurrentes de minIntervalMs", async () => {
    const fake = new FakeFetch([{ body: {} }, { body: {} }, { body: {} }]);
    const sleeps: number[] = [];
    const client = new FortyTwoApiClient("tok", {
      fetch: fake.fetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      minIntervalMs: 500,
      now: () => 1000,
    });
    await Promise.all([client.get("/a"), client.get("/b"), client.get("/c")]);
    expect(sleeps).toEqual([500, 1000]);
  });

  it("n'attend pas quand minIntervalMs vaut 0", async () => {
    const { client, sleeps } = setup([{ body: {} }, { body: {} }]);
    await client.get("/a");
    await client.get("/b");
    expect(sleeps).toEqual([]);
  });
});
