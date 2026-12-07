import "server-only";

import type { Cache } from "@/application/ports";
import type { OAuthConfig } from "@/infra/auth/oauth";
import { MemoryCache } from "@/infra/cache/memory-cache";
import { UpstashCache } from "@/infra/cache/upstash-cache";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name} (voir .env.example)`);
  }
  return value;
}

export function oauthConfig(): OAuthConfig {
  return {
    clientId: required("FORTYTWO_CLIENT_ID"),
    clientSecret: required("FORTYTWO_CLIENT_SECRET"),
    redirectUri: required("FORTYTWO_REDIRECT_URI"),
  };
}

/** Faux tant que le .env n'est pas rempli : le site reste utilisable sans connexion. */
export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.FORTYTWO_CLIENT_ID &&
      process.env.FORTYTWO_CLIENT_SECRET &&
      process.env.FORTYTWO_REDIRECT_URI &&
      process.env.SESSION_SECRET,
  );
}

export function sessionPassword(): string {
  const password = required("SESSION_SECRET");
  if (password.length < 32) {
    throw new Error("SESSION_SECRET doit faire au moins 32 caractères");
  }
  return password;
}

// Un seul cache par processus (le MemoryCache doit survivre entre les requêtes).
const globalForCache = globalThis as unknown as { __42leetsCache?: Cache };

export function cache(): Cache {
  if (!globalForCache.__42leetsCache) {
    // L'intégration Upstash de Vercel expose les mêmes valeurs sous les noms KV_*.
    const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
    if (url && token) {
      globalForCache.__42leetsCache = UpstashCache.fromEnv(url, token);
    } else {
      if (process.env.NODE_ENV === "production") {
        console.warn("[42leets] Upstash non configuré : cache en mémoire, non partagé.");
      }
      globalForCache.__42leetsCache = new MemoryCache();
    }
  }
  return globalForCache.__42leetsCache;
}
