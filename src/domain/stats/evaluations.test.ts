import { describe, expect, it } from "vitest";
import { summarizeEvaluations, type Evaluation } from "./evaluations";

const NOW = new Date("2026-12-07T12:00:00Z");
const DAY = 86_400_000;

function evaluation(overrides: Partial<Evaluation> = {}): Evaluation {
  return {
    finalMark: 100,
    beginAt: NOW.toISOString(),
    flag: "Ok",
    filledAt: null,
    corrector: null,
    correcteds: [],
    ...overrides,
  };
}

const summarize = (recentGiven: Evaluation[], givenTotal = 0, receivedTotal = 0) =>
  summarizeEvaluations({ givenTotal, receivedTotal, recentGiven, recentReceived: [] }, NOW);

describe("summarizeEvaluations", () => {
  it("renvoie null pour le ratio quand rien n'est reçu", () => {
    expect(summarize([], 10, 0).givenPerReceived).toBeNull();
  });

  it("calcule les évaluations données par évaluation reçue", () => {
    expect(summarize([], 30, 20).givenPerReceived).toBe(1.5);
    expect(summarize([], 0, 4).givenPerReceived).toBe(0);
  });

  it("recopie les totaux et la taille de l'échantillon", () => {
    const s = summarize([evaluation(), evaluation()], 12, 7);
    expect(s).toMatchObject({ givenTotal: 12, receivedTotal: 7, sampleSize: 2 });
  });

  it("calcule la moyenne des notes", () => {
    expect(summarize([evaluation({ finalMark: 100 }), evaluation({ finalMark: 50 })]).averageMarkGiven).toBe(75);
  });

  it("ignore les notes null dans la moyenne mais les garde dans l'échantillon", () => {
    const s = summarize([evaluation({ finalMark: 100 }), evaluation({ finalMark: null })]);
    expect(s.averageMarkGiven).toBe(100);
    expect(s.sampleSize).toBe(2);
  });

  it("prend en compte une note à 0 dans la moyenne", () => {
    expect(summarize([evaluation({ finalMark: 0 }), evaluation({ finalMark: 100 })]).averageMarkGiven).toBe(50);
  });

  it("renvoie une moyenne null pour un échantillon vide ou sans note", () => {
    expect(summarize([]).averageMarkGiven).toBeNull();
    expect(summarize([evaluation({ finalMark: null })]).averageMarkGiven).toBeNull();
  });

  it("renvoie des zéros pour un échantillon vide", () => {
    expect(summarize([])).toMatchObject({ givenLast30Days: 0, outstandingGiven: 0, sampleSize: 0 });
  });
});

describe("summarizeEvaluations - 30 derniers jours", () => {
  const at = (ms: number) => evaluation({ beginAt: new Date(NOW.getTime() + ms).toISOString() });

  it("inclut l'instant exact J-30 et exclut une milliseconde avant", () => {
    expect(summarize([at(-30 * DAY)]).givenLast30Days).toBe(1);
    expect(summarize([at(-30 * DAY - 1)]).givenLast30Days).toBe(0);
  });

  it("inclut maintenant et exclut une date future", () => {
    expect(summarize([at(0)]).givenLast30Days).toBe(1);
    expect(summarize([at(1)]).givenLast30Days).toBe(0);
  });

  it("exclut les dates null ou illisibles", () => {
    const s = summarize([evaluation({ beginAt: null }), evaluation({ beginAt: "nimporte quoi" })]);
    expect(s.givenLast30Days).toBe(0);
  });
});

describe("summarizeEvaluations - outstanding", () => {
  it("compte uniquement le drapeau « Outstanding project »", () => {
    const s = summarize([
      evaluation({ flag: "Outstanding project" }),
      evaluation({ flag: "Outstanding project" }),
      evaluation({ flag: "Ok" }),
      evaluation({ flag: null }),
      evaluation({ flag: "outstanding project" }),
    ]);
    expect(s.outstandingGiven).toBe(2);
  });
});

describe("summarizeEvaluations - erreurs", () => {
  it.each([
    [-1, 0],
    [1.5, 0],
    [0, -1],
    [0, 2.5],
    [Number.NaN, 0],
  ])("refuse les totaux (given %s, received %s)", (given, received) => {
    expect(() => summarize([], given, received)).toThrow(RangeError);
  });
});
