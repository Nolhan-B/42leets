export const FORTY_TWO_API_URL = "https://api.intra.42.fr";
/** L'intra est derrière Cloudflare : un client identifiable passe mieux que « node ». */
export const USER_AGENT = "42leets/1.0 (+https://github.com/Nolhan-B/42leets)";

export type Query = Record<string, string | number | boolean>;

export class FortyTwoApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`API 42 : ${status} sur ${path}`);
    this.name = "FortyTwoApiError";
  }
}

/** Le token est expiré ou révoqué : il faut se reconnecter. */
export class FortyTwoUnauthorizedError extends FortyTwoApiError {
  constructor(path: string) {
    super(401, path);
    this.name = "FortyTwoUnauthorizedError";
  }
}

export interface ApiClientOptions {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  baseUrl?: string;
  /** Nouvelles tentatives après un 429 (limite de requêtes de l'API). */
  maxRetries?: number;
  /**
   * Écart minimal entre deux requêtes de ce client, pour ne pas envoyer de
   * rafale à l'API (limitée à 2 req/s par application). 0 = pas d'écart.
   */
  minIntervalMs?: number;
  now?: () => number;
}

const PAGE_SIZE = 100;
/** Réponse 2xx inexploitable : traitée comme une passerelle défaillante. */
const UNEXPECTED_RESPONSE = 502;
const DEFAULT_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 10_000;

/**
 * Client HTTP minimal de l'API 42 : authentification, pagination,
 * comptage via l'en-tête X-Total et attente sur les 429.
 */
export class FortyTwoApiClient {
  private readonly fetchFn: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly baseUrl: string;
  private readonly maxRetries: number;
  private readonly minIntervalMs: number;
  private readonly now: () => number;
  /** Instant à partir duquel la prochaine requête peut partir. */
  private nextSlot = 0;

  constructor(
    private readonly accessToken: string,
    options: ApiClientOptions = {},
  ) {
    this.fetchFn = options.fetch ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.baseUrl = options.baseUrl ?? FORTY_TWO_API_URL;
    this.maxRetries = options.maxRetries ?? 3;
    this.minIntervalMs = options.minIntervalMs ?? 0;
    this.now = options.now ?? Date.now;
  }

  async get<T = unknown>(path: string, query: Query = {}): Promise<T> {
    const response = await this.request(path, query);
    return (await response.json()) as T;
  }

  /** Toutes les pages d'une liste, dans la limite de `maxPages`. */
  async getAll<T = unknown>(path: string, query: Query = {}, maxPages = 20): Promise<T[]> {
    const items: T[] = [];
    for (let page = 1; page <= maxPages; page++) {
      const batch = await this.get<unknown>(path, {
        ...query,
        "page[size]": PAGE_SIZE,
        "page[number]": page,
      });
      if (!Array.isArray(batch)) {
        throw new FortyTwoApiError(UNEXPECTED_RESPONSE, `${path} (liste attendue)`);
      }
      items.push(...(batch as T[]));
      if (batch.length < PAGE_SIZE) break;
    }
    return items;
  }

  /** Nombre d'éléments d'une liste, en une seule requête (en-tête X-Total). */
  async count(path: string, query: Query = {}): Promise<number> {
    const response = await this.request(path, { ...query, "page[size]": 1 });
    const header = response.headers.get("x-total");
    // Number(null) et Number("") valent 0 : un en-tête absent passerait pour
    // « aucun élément », et une stat fausse serait mise en cache.
    const total = header === null || header.trim() === "" ? Number.NaN : Number(header);
    if (!Number.isInteger(total) || total < 0) {
      throw new FortyTwoApiError(UNEXPECTED_RESPONSE, `${path} (X-Total absent ou invalide)`);
    }
    return total;
  }

  private async request(path: string, query: Query): Promise<Response> {
    const url = new URL(path, this.baseUrl);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, String(value));
    }

    for (let attempt = 0; ; attempt++) {
      await this.waitForSlot();
      const response = await this.fetchFn(url, {
        headers: { Authorization: `Bearer ${this.accessToken}`, "User-Agent": USER_AGENT },
        cache: "no-store",
      });
      if (response.ok) return response;
      if (response.status === 401) throw new FortyTwoUnauthorizedError(path);
      if (response.status === 429 && attempt < this.maxRetries) {
        const delay = retryDelay(response, attempt);
        // Une fonction serverless ne peut pas attendre une heure : on abandonne.
        if (delay > MAX_RETRY_DELAY_MS) throw new FortyTwoApiError(429, path);
        await this.sleep(delay);
        continue;
      }
      throw new FortyTwoApiError(response.status, path);
    }
  }

  /** Réserve un créneau ; les appels concurrents sont espacés les uns des autres. */
  private async waitForSlot(): Promise<void> {
    if (this.minIntervalMs <= 0) return;
    const now = this.now();
    const slot = Math.max(now, this.nextSlot);
    this.nextSlot = slot + this.minIntervalMs;
    if (slot > now) await this.sleep(slot - now);
  }
}

function retryDelay(response: Response, attempt: number): number {
  const retryAfter = Number(response.headers.get("retry-after"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return retryAfter * 1000;
  }
  return DEFAULT_RETRY_DELAY_MS * 2 ** attempt;
}
