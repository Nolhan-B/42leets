import { Redis } from "@upstash/redis";
import type { Cache } from "@/application/ports";

/** Cache partagé entre les instances serverless, via l'API REST d'Upstash. */
export class UpstashCache implements Cache {
  constructor(private readonly redis: Redis) {}

  static fromEnv(url: string, token: string): UpstashCache {
    return new UpstashCache(new Redis({ url, token }));
  }

  async get<T>(key: string): Promise<T | null> {
    return (await this.redis.get<T>(key)) ?? null;
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds === undefined) {
      await this.redis.set(key, value);
    } else {
      await this.redis.set(key, value, { ex: ttlSeconds });
    }
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }
}
