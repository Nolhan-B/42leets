import { describe, expect, it } from "vitest";
import { MemoryCache } from "@/infra/cache/memory-cache";
import { FakeGateway, makeStudent } from "./fake-gateway";
import {
  loadProfile,
  PROFILE_TTL_SECONDS,
  profileCacheKey,
  RECENT_EVALUATIONS_SAMPLE,
  type Profile,
} from "./load-profile";

const NOW = new Date("2026-12-07T12:00:00.000Z");

function setup() {
  const clock = { now: NOW.getTime() };
  const cache = new MemoryCache(() => clock.now);
  const gateway = new FakeGateway(makeStudent());
  gateway.coalition = { name: "The Gorgons", color: "#abcdef", imageUrl: null };
  gateway.logtime = { "2026-12-01": 3600 };
  gateway.rncpEvents = 4;
  gateway.evaluationsGiven = 30;
  gateway.evaluationsReceived = 20;
  gateway.recentGiven = [
    {
      finalMark: 100,
      beginAt: NOW.toISOString(),
      flag: "Ok",
      filledAt: null,
      corrector: "jdupont",
      correcteds: ["alice"],
    },
  ];
  gateway.recentReceived = [
    {
      finalMark: 90,
      beginAt: NOW.toISOString(),
      flag: "Ok",
      filledAt: null,
      corrector: "bob",
      correcteds: ["jdupont"],
    },
  ];
  return { clock, cache, gateway };
}

describe("loadProfile", () => {
  it("assemble le profil depuis le gateway", async () => {
    const { cache, gateway } = setup();
    const profile = await loadProfile(gateway, cache, 42, { now: NOW });
    expect(profile).toEqual({
      student: gateway.me,
      coalition: gateway.coalition,
      logtime: { "2026-12-01": 3600 },
      rncpEvents: 4,
      evaluations: {
        givenTotal: 30,
        receivedTotal: 20,
        recentGiven: gateway.recentGiven,
        recentReceived: gateway.recentReceived,
      },
      fetchedAt: "2026-12-07T12:00:00.000Z",
    });
  });

  it("lit le logtime depuis le début du cursus et demande l'échantillon d'évaluations prévu", async () => {
    const { cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    expect(gateway.calls.find((c) => c.method === "getDailyLogtime")?.args).toEqual([
      42,
      "2025-09-15T08:00:00.000Z",
    ]);
    expect(gateway.calls.find((c) => c.method === "getRecentEvaluationsGiven")?.args).toEqual([
      42,
      RECENT_EVALUATIONS_SAMPLE,
    ]);
  });

  it("n'interroge pas l'API au deuxième appel (cache)", async () => {
    const { cache, gateway } = setup();
    const first = await loadProfile(gateway, cache, 42, { now: NOW });
    const callsAfterFirst = gateway.count();
    const second = await loadProfile(gateway, cache, 42, { now: NOW });
    expect(gateway.count()).toBe(callsAfterFirst);
    expect(second).toEqual(first);
  });

  it("garde le profil dans le cache sous la clé de l'utilisateur", async () => {
    const { cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    expect(await cache.get<Profile>(profileCacheKey(42))).not.toBeNull();
    expect(await cache.get<Profile>(profileCacheKey(43))).toBeNull();
  });

  it("relit l'API avec refresh même si le cache est plein", async () => {
    const { cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    gateway.rncpEvents = 9;
    const refreshed = await loadProfile(gateway, cache, 42, { now: NOW, refresh: true });
    expect(gateway.count("getMe")).toBe(2);
    expect(refreshed.rncpEvents).toBe(9);
  });

  it("met à jour le cache après un refresh", async () => {
    const { cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    gateway.rncpEvents = 9;
    await loadProfile(gateway, cache, 42, { now: NOW, refresh: true });
    const next = await loadProfile(gateway, cache, 42, { now: NOW });
    expect(next.rncpEvents).toBe(9);
    expect(gateway.count("getMe")).toBe(2);
  });

  it("relit l'API une fois le TTL de 15 minutes écoulé", async () => {
    const { clock, cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    clock.now += PROFILE_TTL_SECONDS * 1000 - 1;
    await loadProfile(gateway, cache, 42, { now: NOW });
    expect(gateway.count("getMe")).toBe(1);
    clock.now += 1;
    await loadProfile(gateway, cache, 42, { now: NOW });
    expect(gateway.count("getMe")).toBe(2);
  });

  it("refuse un profil dont l'id ne correspond pas à la session, sans rien mettre en cache", async () => {
    const { cache, gateway } = setup();
    await expect(loadProfile(gateway, cache, 99, { now: NOW })).rejects.toThrow(
      /ne correspond pas/,
    );
    expect(await cache.get(profileCacheKey(99))).toBeNull();
    expect(gateway.count("getCoalition")).toBe(0);
  });

  it("ne mélange pas les profils de deux utilisateurs", async () => {
    const { cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    gateway.me = makeStudent({ id: 7, login: "autre" });
    const other = await loadProfile(gateway, cache, 7, { now: NOW });
    expect(other.student.login).toBe("autre");
  });

  it("propage l'erreur du gateway sans rien mettre en cache", async () => {
    const { cache, gateway } = setup();
    gateway.countRncpEvents = () => Promise.reject(new Error("API en panne"));
    await expect(loadProfile(gateway, cache, 42, { now: NOW })).rejects.toThrow("API en panne");
    expect(await cache.get(profileCacheKey(42))).toBeNull();
  });

  it("charge l'échantillon d'évaluations reçues avec la taille prévue", async () => {
    const { cache, gateway } = setup();
    const profile = await loadProfile(gateway, cache, 42, { now: NOW });
    expect(gateway.calls.find((c) => c.method === "getRecentEvaluationsReceived")?.args).toEqual([
      42,
      RECENT_EVALUATIONS_SAMPLE,
    ]);
    expect(profile.evaluations.recentReceived).toEqual(gateway.recentReceived);
  });

  it("met les évaluations reçues dans le cache et les restitue sans nouvel appel", async () => {
    const { cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    const cached = await cache.get<Profile>(profileCacheKey(42));
    expect(cached?.evaluations.recentReceived).toEqual(gateway.recentReceived);
    gateway.recentReceived = [];
    const again = await loadProfile(gateway, cache, 42, { now: NOW });
    expect(again.evaluations.recentReceived).toHaveLength(1);
    expect(gateway.count("getRecentEvaluationsReceived")).toBe(1);
  });

  it("relit les évaluations reçues avec refresh", async () => {
    const { cache, gateway } = setup();
    await loadProfile(gateway, cache, 42, { now: NOW });
    gateway.recentReceived = [];
    const refreshed = await loadProfile(gateway, cache, 42, { now: NOW, refresh: true });
    expect(refreshed.evaluations.recentReceived).toEqual([]);
  });

  it("utilise la clé de cache versionnée profile:v3", () => {
    expect(profileCacheKey(42)).toBe("profile:v3:42");
  });

  it("ignore un ancien profil mis en cache sous la clé v2", async () => {
    const { cache, gateway } = setup();
    await cache.set("profile:v2:42", { student: gateway.me }, 60);
    const profile = await loadProfile(gateway, cache, 42, { now: NOW });
    expect(profile.evaluations.recentReceived).toEqual(gateway.recentReceived);
    expect(gateway.count("getMe")).toBe(1);
  });

  it("propage l'échec du chargement des évaluations reçues sans rien mettre en cache", async () => {
    const { cache, gateway } = setup();
    gateway.failing.add("getRecentEvaluationsReceived");
    await expect(loadProfile(gateway, cache, 42, { now: NOW })).rejects.toThrow(/en échec/);
    expect(await cache.get(profileCacheKey(42))).toBeNull();
  });
});
