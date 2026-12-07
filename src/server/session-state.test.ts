import { describe, expect, it } from "vitest";
import {
  safeNextPath,
  sessionState,
  shouldDestroySessionAfterRefreshFailure,
  type SessionData,
} from "./session-state";

const NOW = 1_800_000_000_000;

function data(overrides: Partial<SessionData> = {}): SessionData {
  return {
    userId: 42,
    login: "jdupont",
    imageUrl: "https://cdn.test/a.jpg",
    accessToken: "access",
    refreshToken: "refresh",
    expiresAt: NOW + 3_600_000,
    ...overrides,
  };
}

describe("sessionState", () => {
  it("est anonyme pour une session vide", () => {
    expect(sessionState({}, NOW)).toEqual({ status: "anonymous" });
  });

  it.each([
    ["userId", { userId: undefined }],
    ["login", { login: undefined }],
    ["login vide", { login: "" }],
    ["accessToken", { accessToken: undefined }],
  ])("est anonyme quand %s manque", (_label, overrides) => {
    expect(sessionState(data(overrides), NOW)).toEqual({ status: "anonymous" });
  });

  it("est active avec un token valide", () => {
    expect(sessionState(data(), NOW)).toEqual({
      status: "active",
      session: { userId: 42, login: "jdupont", imageUrl: "https://cdn.test/a.jpg", accessToken: "access" },
    });
  });

  it("met imageUrl à null quand elle est absente", () => {
    const state = sessionState(data({ imageUrl: undefined }), NOW);
    expect(state).toMatchObject({ status: "active", session: { imageUrl: null } });
  });

  it("accepte un userId à 0 mais pas absent", () => {
    expect(sessionState(data({ userId: 0 }), NOW).status).toBe("active");
  });

  it("est expirée quand le token est passé et qu'un refresh token existe", () => {
    expect(sessionState(data({ expiresAt: NOW - 1 }), NOW)).toEqual({ status: "expired" });
  });

  it("est anonyme quand le token est passé sans refresh token", () => {
    expect(sessionState(data({ expiresAt: NOW - 1, refreshToken: null }), NOW)).toEqual({ status: "anonymous" });
    expect(sessionState(data({ expiresAt: NOW - 1, refreshToken: undefined }), NOW)).toEqual({ status: "anonymous" });
  });

  it("considère expirée une session sans expiresAt", () => {
    expect(sessionState(data({ expiresAt: undefined }), NOW).status).toBe("expired");
  });

  it("applique une marge de 60 s : expirée à exactement 60 s de l'expiration", () => {
    expect(sessionState(data({ expiresAt: NOW + 60_000 }), NOW).status).toBe("expired");
  });

  it("applique une marge de 60 s : encore active à 60 s + 1 ms", () => {
    expect(sessionState(data({ expiresAt: NOW + 60_001 }), NOW).status).toBe("active");
  });
});

describe("safeNextPath", () => {
  it.each(["/dashboard", "/projects/42", "/a?b=c#d", "/"])("accepte le chemin interne %j", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    ["//evil.com", "//evil.com"],
    ["http://evil.com", "http://evil.com"],
    ["https://evil.com", "https://evil.com"],
    ["/\\evil.com", "/\\evil.com"],
    ["\\\\evil.com", "\\\\evil.com"],
    ["/a\\b", "/a\\b"],
    ["chemin relatif", "dashboard"],
    ["javascript:", "javascript:alert(1)"],
  ])("refuse %s", (_label, path) => {
    expect(safeNextPath(path)).toBe("/dashboard");
  });

  it("renvoie le repli pour null et chaîne vide", () => {
    expect(safeNextPath(null)).toBe("/dashboard");
    expect(safeNextPath("")).toBe("/dashboard");
  });

  it("utilise le repli fourni", () => {
    expect(safeNextPath(null, "/home")).toBe("/home");
    expect(safeNextPath("//evil.com", "/home")).toBe("/home");
  });
});

describe("safeNextPath - caractères de contrôle", () => {
  it.each(["/\t/evil.com", "/\n/evil.com", "/\r/evil.com", "/%09/evil.com".replace("%09", "\t"), "/\u0000x", "/\\evil.com"])(
    "refuse %j, qu'un navigateur résoudrait vers un autre domaine",
    (path) => {
      expect(safeNextPath(path)).toBe("/dashboard");
    },
  );

  it("garde un chemin encodé sans quitter l'origine", () => {
    expect(safeNextPath("/%2F%2Fevil.com")).toBe("/%2F%2Fevil.com");
  });
});

describe("shouldDestroySessionAfterRefreshFailure", () => {
  it.each([400, 401])("détruit la session sur un refus définitif (%i)", (status) => {
    expect(shouldDestroySessionAfterRefreshFailure(status)).toBe(true);
  });

  it.each([null, 429, 500, 503])("garde la session sur une panne passagère (%s)", (status) => {
    expect(shouldDestroySessionAfterRefreshFailure(status)).toBe(false);
  });
});
