import { describe, expect, it } from "vitest";
import { FakeFetch, type Responder } from "../testing/fake-fetch";
import { FortyTwoApiClient, FortyTwoApiError } from "./api-client";
import { FortyTwoApiGateway } from "./gateway";

function setup(replies: Responder[]) {
  const fake = new FakeFetch(replies);
  const client = new FortyTwoApiClient("tok", { fetch: fake.fetch, sleep: async () => {} });
  return { fake, gateway: new FortyTwoApiGateway(client) };
}


describe("FortyTwoApiGateway", () => {
  it("getMe appelle /v2/me et mappe l'étudiant", async () => {
    const { fake, gateway } = setup([{ body: { id: 1, login: "a" } }]);
    const me = await gateway.getMe();
    expect(fake.paths).toEqual(["/v2/me"]);
    expect(me).toMatchObject({ id: 1, login: "a" });
  });

  it("getCoalition appelle /v2/users/:id/coalitions", async () => {
    const { fake, gateway } = setup([{ body: [{ name: "X" }] }]);
    expect(await gateway.getCoalition(7)).toMatchObject({ name: "X" });
    expect(fake.paths).toEqual(["/v2/users/7/coalitions"]);
  });

  it("getDailyLogtime appelle locations_stats avec begin_at au format jour", async () => {
    const { fake, gateway } = setup([{ body: { "2026-12-01": "01:00:00" } }]);
    const logtime = await gateway.getDailyLogtime(7, "2025-09-15T08:00:00.000Z");
    expect(logtime).toEqual({ "2026-12-01": 3600 });
    expect(fake.paths).toEqual(["/v2/users/7/locations_stats"]);
    expect(fake.calls[0].url.searchParams.get("begin_at")).toBe("2025-09-15");
  });

  it("getDailyLogtime n'envoie pas begin_at quand since est null", async () => {
    const { fake, gateway } = setup([{ body: {} }]);
    await gateway.getDailyLogtime(7, null);
    expect(fake.calls[0].url.searchParams.has("begin_at")).toBe(false);
  });

  it("countRncpEvents parcourt /v2/users/:id/events et exclut les événements externes", async () => {
    const { fake, gateway } = setup([{ body: [{ kind: "conference" }, { kind: "extern" }] }]);
    expect(await gateway.countRncpEvents(7)).toBe(1);
    expect(fake.paths).toEqual(["/v2/users/7/events"]);
  });

  it("countEvaluationsGiven lit X-Total sur as_corrector", async () => {
    const { fake, gateway } = setup([{ headers: { "X-Total": "42" } }]);
    expect(await gateway.countEvaluationsGiven(7)).toBe(42);
    expect(fake.paths).toEqual(["/v2/users/7/scale_teams/as_corrector"]);
  });

  it("countEvaluationsReceived lit X-Total sur as_corrected", async () => {
    const { fake, gateway } = setup([{ headers: { "X-Total": "17" } }]);
    expect(await gateway.countEvaluationsReceived(7)).toBe(17);
    expect(fake.paths).toEqual(["/v2/users/7/scale_teams/as_corrected"]);
  });

  it("getRecentEvaluationsGiven demande les `limit` plus récentes et les mappe", async () => {
    const { fake, gateway } = setup([
      { body: [{ final_mark: 90, begin_at: "2026-12-01T00:00:00Z", flag: { name: "Ok" } }] },
    ]);
    const evaluations = await gateway.getRecentEvaluationsGiven(7, 100);
    expect(evaluations).toEqual([
      { finalMark: 90, beginAt: "2026-12-01T00:00:00Z", flag: "Ok", filledAt: null, corrector: null, correcteds: [] },
    ]);
    expect(fake.paths).toEqual(["/v2/users/7/scale_teams/as_corrector"]);
    expect(fake.calls[0].url.searchParams.get("page[size]")).toBe("100");
    expect(fake.calls[0].url.searchParams.get("sort")).toBe("-begin_at");
  });

  it("getRecentEvaluationsGiven renvoie une liste vide si la réponse n'est pas un tableau", async () => {
    const { gateway } = setup([{ body: { error: "x" } }]);
    expect(await gateway.getRecentEvaluationsGiven(7, 10)).toEqual([]);
  });

  it("getRecentEvaluationsReceived interroge as_corrected, les `limit` plus récentes, et mappe", async () => {
    const { fake, gateway } = setup([
      {
        body: [
          {
            final_mark: 80,
            begin_at: "2026-12-01T00:00:00Z",
            filled_at: "2026-12-01T00:20:00Z",
            flag: { name: "Ok" },
            corrector: { login: "bob" },
            correcteds: [{ login: "jdupont" }],
          },
        ],
      },
    ]);
    const evaluations = await gateway.getRecentEvaluationsReceived(7, 50);
    expect(evaluations).toEqual([
      {
        finalMark: 80,
        beginAt: "2026-12-01T00:00:00Z",
        flag: "Ok",
        filledAt: "2026-12-01T00:20:00Z",
        corrector: "bob",
        correcteds: ["jdupont"],
      },
    ]);
    expect(fake.paths).toEqual(["/v2/users/7/scale_teams/as_corrected"]);
    expect(fake.calls[0].url.searchParams.get("page[size]")).toBe("50");
    expect(fake.calls[0].url.searchParams.get("sort")).toBe("-begin_at");
  });

  it("getRecentEvaluationsReceived renvoie une liste vide si la réponse n'est pas un tableau", async () => {
    const { gateway } = setup([{ body: { error: "x" } }]);
    expect(await gateway.getRecentEvaluationsReceived(7, 10)).toEqual([]);
  });


  it("envoie le token du client à chaque appel", async () => {
    const { fake, gateway } = setup([{ body: { id: 1, login: "a" } }]);
    await gateway.getMe();
    expect(fake.calls[0].headers.get("authorization")).toBe("Bearer tok");
  });
});

describe("FortyTwoApiGateway.getUser", () => {
  it("appelle /v2/users/:login et mappe l'étudiant", async () => {
    const { fake, gateway } = setup([{ body: { id: 7, login: "alice" } }]);
    expect(await gateway.getUser("alice")).toMatchObject({ id: 7, login: "alice" });
    expect(fake.paths).toEqual(["/v2/users/alice"]);
  });

  it("renvoie null sur un 404", async () => {
    const { gateway } = setup([{ status: 404 }]);
    expect(await gateway.getUser("inconnu")).toBeNull();
  });

  it.each([401, 403, 500])("propage l'erreur %s", async (status) => {
    const { gateway } = setup([{ status }]);
    const error = await gateway.getUser("alice").catch((e) => e);
    expect(error).toBeInstanceOf(FortyTwoApiError);
    expect(error.status).toBe(status);
  });

  it("encode le login dans l'URL", async () => {
    const { fake, gateway } = setup([{ body: { id: 1, login: "x" } }]);
    await gateway.getUser("a/b?c=d#e");
    expect(fake.calls[0].url.pathname).toBe("/v2/users/a%2Fb%3Fc%3Dd%23e");
    expect(fake.calls[0].url.search).toBe("");
  });
});
