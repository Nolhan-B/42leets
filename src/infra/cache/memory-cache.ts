import type { Cache } from "@/application/ports";

/**
 * Cache en mémoire du processus. Sert en développement sans Redis et dans les
 * tests ; en production serverless chaque instance aurait le sien.
 */
export class MemoryCache implements Cache {
  private readonly store = new Map<string, { value: unknown; expiresAt: number | null }>();

  constructor(private readonly now: () => number = Date.now) {}

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= this.now()) {
      this.store.delete(key);
      return null;
    }
    // Copie : comme avec Redis, l'appelant ne modifie pas la valeur stockée.
    return structuredClone(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    this.store.set(key, {
      value: structuredClone(value),
      expiresAt: ttlSeconds === undefined ? null : this.now() + ttlSeconds * 1000,
    });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }
}
