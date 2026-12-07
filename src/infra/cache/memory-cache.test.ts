import { describe, expect, it } from "vitest";
import { MemoryCache } from "./memory-cache";

function setup() {
  const clock = { now: 1_000_000 };
  return { clock, cache: new MemoryCache(() => clock.now) };
}

describe("MemoryCache", () => {
  it("renvoie null pour une clé inconnue", async () => {
    expect(await setup().cache.get("absent")).toBeNull();
  });

  it("renvoie la valeur enregistrée", async () => {
    const { cache } = setup();
    await cache.set("k", { a: 1 });
    expect(await cache.get("k")).toEqual({ a: 1 });
  });

  it("écrase une valeur existante", async () => {
    const { cache } = setup();
    await cache.set("k", 1);
    await cache.set("k", 2);
    expect(await cache.get("k")).toBe(2);
  });

  it("garde séparées des clés différentes", async () => {
    const { cache } = setup();
    await cache.set("a", 1);
    await cache.set("b", 2);
    expect(await cache.get("a")).toBe(1);
    expect(await cache.get("b")).toBe(2);
  });

  it("supprime une clé", async () => {
    const { cache } = setup();
    await cache.set("k", 1);
    await cache.delete("k");
    expect(await cache.get("k")).toBeNull();
  });

  it("supprimer une clé inconnue ne lève pas d'erreur", async () => {
    await expect(setup().cache.delete("absent")).resolves.toBeUndefined();
  });

  it("conserve la valeur avant la fin du TTL", async () => {
    const { cache, clock } = setup();
    await cache.set("k", "v", 10);
    clock.now += 9_999;
    expect(await cache.get("k")).toBe("v");
  });

  it("expire la valeur exactement à la fin du TTL", async () => {
    const { cache, clock } = setup();
    await cache.set("k", "v", 10);
    clock.now += 10_000;
    expect(await cache.get("k")).toBeNull();
  });

  it("n'expire jamais sans TTL", async () => {
    const { cache, clock } = setup();
    await cache.set("k", "v");
    clock.now += 10 * 365 * 86_400_000;
    expect(await cache.get("k")).toBe("v");
  });

  it("renouvelle le TTL à chaque écriture", async () => {
    const { cache, clock } = setup();
    await cache.set("k", "v", 10);
    clock.now += 8_000;
    await cache.set("k", "w", 10);
    clock.now += 8_000;
    expect(await cache.get("k")).toBe("w");
  });

  it("permet de passer d'un TTL à aucun TTL en réécrivant", async () => {
    const { cache, clock } = setup();
    await cache.set("k", "v", 1);
    await cache.set("k", "v");
    clock.now += 100_000;
    expect(await cache.get("k")).toBe("v");
  });

  it("stocke une copie : modifier l'objet d'origine ne change pas le cache", async () => {
    const { cache } = setup();
    const original = { list: [1, 2] };
    await cache.set("k", original);
    original.list.push(3);
    expect(await cache.get("k")).toEqual({ list: [1, 2] });
  });

  it("renvoie une copie : modifier le résultat ne change pas le cache", async () => {
    const { cache } = setup();
    await cache.set("k", { list: [1, 2] });
    const first = await cache.get<{ list: number[] }>("k");
    first!.list.push(3);
    expect(await cache.get("k")).toEqual({ list: [1, 2] });
  });

  it("distingue la valeur 0 de l'absence", async () => {
    const { cache } = setup();
    await cache.set("k", 0);
    expect(await cache.get("k")).toBe(0);
  });
});
