import { describe, expect, it } from "vitest";
import { MemoryCache } from "@/infra/cache/memory-cache";
import { FakeGateway, makeStudent } from "./fake-gateway";
import {
  loadPeer,
  normalizeLogin,
  PEER_NOT_FOUND_TTL_SECONDS,
  PEER_PARTIAL_TTL_SECONDS,
  PEER_TTL_SECONDS,
  peerCacheKey,
} from "./load-peer";

const NOW = new Date("2026-12-07T12:00:00.000Z");

function setup() {
  const clock = { now: NOW.getTime() };
  const cache = new MemoryCache(() => clock.now);
  const gateway = new FakeGateway(makeStudent());
  const peer = makeStudent({ id: 7, login: "alice" });
  gateway.users.set("alice", peer);
  gateway.coalition = { name: "The Gorgons", color: "#abcdef", imageUrl: null };
  gateway.logtime = { "2026-12-01": 3600 };
  gateway.evaluationsGiven = 12;
  return { clock, cache, gateway, peer };
}

describe("normalizeLogin", () => {
  it.each([
    ["alice", "alice"],
    ["  Alice  ", "alice"],
    ["ALICE-2", "alice-2"],
    ["a", "a"],
    ["a".repeat(20), "a".repeat(20)],
    ["42", "42"],
  ])("normalise %j en %j", (input, expected) => {
    expect(normalizeLogin(input)).toBe(expected);
  });

  it.each(["", "   ", "a".repeat(21), "al ice", "alice/..", "al_ice", "alicé", "a.b", "a?b=1"])(
    "refuse %j",
    (input) => {
      expect(normalizeLogin(input)).toBeNull();
    },
  );
});

// Seuls les champs affichés sont gardés : le cache est partagé entre utilisateurs.
function publicFields(student: ReturnType<typeof makeStudent>) {
  const { id, login, displayName, imageUrl, campus, level, projects } = student;
  return { id, login, displayName, imageUrl, campus, level, projects };
}

describe("loadPeer", () => {
  it("renvoie found avec le profil assemblé", async () => {
    const { cache, gateway, peer } = setup();
    const result = await loadPeer(gateway, cache, "alice", { now: NOW });
    expect(result).toEqual({
      status: "found",
      peer: {
        student: publicFields(peer),
        coalition: gateway.coalition,
        logtime: { "2026-12-01": 3600 },
        evaluationsGiven: 12,
        fetchedAt: "2026-12-07T12:00:00.000Z",
      },
    });
  });

  it("interroge les données facultatives avec l'id et le début de cursus du pair", async () => {
    const { cache, gateway, peer } = setup();
    await loadPeer(gateway, cache, "alice", { now: NOW });
    expect(gateway.calls).toContainEqual({ method: "getCoalition", args: [7] });
    expect(gateway.calls).toContainEqual({
      method: "getDailyLogtime",
      args: [7, peer.cursusBeganAt],
    });
    expect(gateway.calls).toContainEqual({ method: "countEvaluationsGiven", args: [7] });
  });

  it("renvoie not_found pour un login inconnu, sans appeler les autres données", async () => {
    const { cache, gateway } = setup();
    expect(await loadPeer(gateway, cache, "bob", { now: NOW })).toEqual({ status: "not_found" });
    expect(gateway.count()).toBe(1);
    expect(gateway.count("getUser")).toBe(1);
  });

  it("sert le 2e appel depuis le cache", async () => {
    const { cache, gateway } = setup();
    const first = await loadPeer(gateway, cache, "alice", { now: NOW });
    const second = await loadPeer(gateway, cache, "alice", { now: new Date("2027-01-01") });
    expect(second).toEqual(first);
    expect(gateway.count("getUser")).toBe(1);
  });

  it("met not_found en cache et ne rappelle pas l'API", async () => {
    const { cache, gateway } = setup();
    await loadPeer(gateway, cache, "bob", { now: NOW });
    await loadPeer(gateway, cache, "bob", { now: NOW });
    expect(gateway.count("getUser")).toBe(1);
  });

  it("garde not_found 10 minutes puis réinterroge l'API", async () => {
    const { clock, cache, gateway } = setup();
    await loadPeer(gateway, cache, "bob", { now: NOW });
    clock.now += (PEER_NOT_FOUND_TTL_SECONDS - 1) * 1000;
    await loadPeer(gateway, cache, "bob", { now: NOW });
    expect(gateway.count("getUser")).toBe(1);
    clock.now += 1000;
    await loadPeer(gateway, cache, "bob", { now: NOW });
    expect(gateway.count("getUser")).toBe(2);
  });

  it("retient not_found moins longtemps qu'un profil trouvé", () => {
    expect(PEER_NOT_FOUND_TTL_SECONDS).toBeLessThan(PEER_TTL_SECONDS);
  });

  it("un login créé après un not_found est trouvé une fois le TTL expiré", async () => {
    const { clock, cache, gateway, peer } = setup();
    gateway.users.delete("alice");
    expect((await loadPeer(gateway, cache, "alice", { now: NOW })).status).toBe("not_found");
    gateway.users.set("alice", peer);
    clock.now += PEER_NOT_FOUND_TTL_SECONDS * 1000;
    expect((await loadPeer(gateway, cache, "alice", { now: NOW })).status).toBe("found");
  });

  it("garde un profil trouvé 1 heure puis le recharge", async () => {
    const { clock, cache, gateway } = setup();
    await loadPeer(gateway, cache, "alice", { now: NOW });
    clock.now += (PEER_TTL_SECONDS - 1) * 1000;
    await loadPeer(gateway, cache, "alice", { now: NOW });
    expect(gateway.count("getUser")).toBe(1);
    clock.now += 1000;
    await loadPeer(gateway, cache, "alice", { now: NOW });
    expect(gateway.count("getUser")).toBe(2);
  });

  it("stocke le résultat sous la clé peer:v1:<login>", async () => {
    const { cache, gateway } = setup();
    await loadPeer(gateway, cache, "alice", { now: NOW });
    expect(peerCacheKey("alice")).toBe("peer:v1:alice");
    expect(await cache.get(peerCacheKey("alice"))).toMatchObject({ status: "found" });
  });

  it.each(["getCoalition", "getDailyLogtime", "countEvaluationsGiven"])(
    "met null la donnée facultative quand %s échoue, sans faire échouer le chargement",
    async (method) => {
      const { cache, gateway } = setup();
      gateway.failing.add(method);
      const result = await loadPeer(gateway, cache, "alice", { now: NOW });
      expect(result.status).toBe("found");
      if (result.status !== "found") return;
      const field = {
        getCoalition: "coalition",
        getDailyLogtime: "logtime",
        countEvaluationsGiven: "evaluationsGiven",
      }[method] as "coalition" | "logtime" | "evaluationsGiven";
      expect(result.peer[field]).toBeNull();
    },
  );

  it("met tout le facultatif à null mais garde l'étudiant", async () => {
    const { cache, gateway, peer } = setup();
    gateway.failing = new Set(["getCoalition", "getDailyLogtime", "countEvaluationsGiven"]);
    expect(await loadPeer(gateway, cache, "alice", { now: NOW })).toMatchObject({
      status: "found",
      peer: {
        student: publicFields(peer),
        coalition: null,
        logtime: null,
        evaluationsGiven: null,
      },
    });
  });

  it("ne met pas en cache les champs privés du profil (wallet, points de correction…)", async () => {
    const { cache, gateway } = setup();
    await loadPeer(gateway, cache, "alice", { now: NOW });
    const cached = JSON.stringify(await cache.get(peerCacheKey("alice")));
    for (const field of ["wallet", "correctionPoints", "blackholedAt", "skills"]) {
      expect(cached).not.toContain(`"${field}"`);
    }
  });

  it("relit bientôt un profil incomplet : une panne passagère ne reste pas une heure", async () => {
    const { clock, cache, gateway } = setup();
    gateway.failing.add("getDailyLogtime");
    await loadPeer(gateway, cache, "alice", { now: NOW });
    gateway.failing.clear();

    clock.now += (PEER_PARTIAL_TTL_SECONDS - 1) * 1000;
    await loadPeer(gateway, cache, "alice", { now: NOW });
    expect(gateway.count("getUser")).toBe(1);

    clock.now += 1000;
    const result = await loadPeer(gateway, cache, "alice", { now: NOW });
    expect(gateway.count("getUser")).toBe(2);
    expect(result.status === "found" && result.peer.logtime).not.toBeNull();
  });

  it("propage l'échec de getUser et ne met rien en cache", async () => {
    const { cache, gateway } = setup();
    gateway.failing.add("getUser");
    await expect(loadPeer(gateway, cache, "alice", { now: NOW })).rejects.toThrow("getUser");
    expect(await cache.get(peerCacheKey("alice"))).toBeNull();
  });

  it.each(["Alice", " alice", "alice ", "", "a b", "x".repeat(21)])(
    "lève une RangeError pour le login non normalisé %j, sans appel réseau",
    async (login) => {
      const { cache, gateway } = setup();
      await expect(loadPeer(gateway, cache, login, { now: NOW })).rejects.toBeInstanceOf(RangeError);
      expect(gateway.count()).toBe(0);
    },
  );
});
