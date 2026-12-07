import { describe, expect, it } from "vitest";
import { FakeFetch, type Responder } from "../testing/fake-fetch";
import { FortyTwoApiClient } from "./api-client";
import { FortyTwoApiGateway, MIN_VALIDATED_MARK, validationCountQuery } from "./gateway";

describe("validationCountQuery", () => {
  it("filtre sur les projets corrigés avec la note minimale, sans campus ni date", () => {
    expect(validationCountQuery({})).toEqual({
      "filter[marked]": "true",
      "range[final_mark]": `${MIN_VALIDATED_MARK},125`,
    });
  });

  it("ajoute le campus quand il est fourni", () => {
    expect(validationCountQuery({ campusId: 12 })["filter[campus]"]).toBe(12);
  });

  it("garde le campus 0 (valeur définie)", () => {
    expect(validationCountQuery({ campusId: 0 })).toHaveProperty("filter[campus]", 0);
  });

  it("n'ajoute ni campus ni borne de date par défaut", () => {
    const query = validationCountQuery({});
    expect(query).not.toHaveProperty("filter[campus]");
    expect(query).not.toHaveProperty("range[marked_at]");
  });

  it("termine la borne de date une seconde avant `before`, au format ISO", () => {
    const query = validationCountQuery({ before: "2026-03-01T10:00:00.000Z" });
    expect(query["range[marked_at]"]).toBe("2000-01-01T00:00:00.000Z,2026-03-01T09:59:59.000Z");
  });

  it("gère le passage de minuit pour la borne de fin", () => {
    const query = validationCountQuery({ before: "2026-03-01T00:00:00Z" });
    expect(query["range[marked_at]"]).toBe("2000-01-01T00:00:00.000Z,2026-02-28T23:59:59.000Z");
  });

  it("combine monde/campus et before", () => {
    const query = validationCountQuery({ campusId: 5, before: "2026-03-01T10:00:00Z" });
    expect(query).toMatchObject({ "filter[campus]": 5 });
    expect(query["range[marked_at]"]).toContain("2026-03-01T09:59:59.000Z");
  });
});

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
    expect(evaluations).toEqual([{ finalMark: 90, beginAt: "2026-12-01T00:00:00Z", flag: "Ok" }]);
    expect(fake.paths).toEqual(["/v2/users/7/scale_teams/as_corrector"]);
    expect(fake.calls[0].url.searchParams.get("page[size]")).toBe("100");
    expect(fake.calls[0].url.searchParams.get("sort")).toBe("-begin_at");
  });

  it("getRecentEvaluationsGiven renvoie une liste vide si la réponse n'est pas un tableau", async () => {
    const { gateway } = setup([{ body: { error: "x" } }]);
    expect(await gateway.getRecentEvaluationsGiven(7, 10)).toEqual([]);
  });

  it("countValidations appelle projects_users avec les filtres", async () => {
    const { fake, gateway } = setup([{ headers: { "X-Total": "321" } }]);
    const total = await gateway.countValidations(1314, { campusId: 12, before: "2026-03-01T10:00:00Z" });
    expect(total).toBe(321);
    expect(fake.paths).toEqual(["/v2/projects/1314/projects_users"]);
    const params = fake.calls[0].url.searchParams;
    expect(params.get("filter[campus]")).toBe("12");
    expect(params.get("filter[marked]")).toBe("true");
    expect(params.get("range[marked_at]")).toBe("2000-01-01T00:00:00.000Z,2026-03-01T09:59:59.000Z");
    expect(params.get("page[size]")).toBe("1");
  });

  it("envoie le token du client à chaque appel", async () => {
    const { fake, gateway } = setup([{ body: { id: 1, login: "a" } }]);
    await gateway.getMe();
    expect(fake.calls[0].headers.get("authorization")).toBe("Bearer tok");
  });
});
