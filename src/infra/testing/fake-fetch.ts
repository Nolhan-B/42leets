// Double de `fetch` écrit à la main : rejoue des réponses dans l'ordre et
// enregistre les requêtes reçues.

export interface RecordedCall {
  url: URL;
  headers: Headers;
  method: string;
  body: string | null;
}

export interface FakeReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export type Responder = FakeReply | ((call: RecordedCall) => FakeReply);

export class FakeFetch {
  readonly calls: RecordedCall[] = [];
  private index = 0;

  /** Rejoue `replies` dans l'ordre ; la dernière est répétée si la liste est épuisée. */
  constructor(private readonly replies: Responder[] = [{}]) {}

  readonly fetch: typeof fetch = async (input, init) => {
    const call: RecordedCall = {
      url: new URL(String(input)),
      headers: new Headers(init?.headers),
      method: init?.method ?? "GET",
      body: init?.body === undefined || init.body === null ? null : String(init.body),
    };
    this.calls.push(call);
    const responder = this.replies[Math.min(this.index++, this.replies.length - 1)];
    const reply = typeof responder === "function" ? responder(call) : responder;
    return new Response(JSON.stringify(reply.body ?? []), {
      status: reply.status ?? 200,
      headers: reply.headers,
    });
  };

  get paths(): string[] {
    return this.calls.map((c) => c.url.pathname);
  }
}
