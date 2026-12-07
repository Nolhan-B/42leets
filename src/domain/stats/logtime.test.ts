import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { summarizeLogtime } from "./logtime";

// 2026-12-07 est un lundi.
const TODAY = "2026-12-07";
const ago = (n: number) => addDays(TODAY, -n);

describe("summarizeLogtime - totaux", () => {
  it("renvoie des zéros pour un historique vide", () => {
    const s = summarizeLogtime({}, TODAY, 2);
    expect(s).toMatchObject({
      totalSeconds: 0,
      last7DaysSeconds: 0,
      last30DaysSeconds: 0,
      currentMonthSeconds: 0,
      activeDays: 0,
      bestDay: null,
      currentStreakDays: 0,
    });
  });

  it("inclut le jour J-6 et exclut le jour J-7 dans les 7 jours", () => {
    const s = summarizeLogtime({ [ago(6)]: 10, [ago(7)]: 1000 }, TODAY);
    expect(s.last7DaysSeconds).toBe(10);
    expect(s.last30DaysSeconds).toBe(1010);
  });

  it("inclut aujourd'hui dans les 7 jours", () => {
    expect(summarizeLogtime({ [TODAY]: 5 }, TODAY).last7DaysSeconds).toBe(5);
  });

  it("inclut le jour J-29 et exclut le jour J-30 dans les 30 jours", () => {
    const s = summarizeLogtime({ [ago(29)]: 10, [ago(30)]: 1000 }, TODAY);
    expect(s.last30DaysSeconds).toBe(10);
    expect(s.totalSeconds).toBe(1010);
  });

  it("compte le mois courant uniquement", () => {
    const s = summarizeLogtime(
      { "2026-12-01": 100, [TODAY]: 20, "2026-11-30": 5000, "2025-12-15": 7000 },
      TODAY,
    );
    expect(s.currentMonthSeconds).toBe(120);
    expect(s.totalSeconds).toBe(12_120);
  });

  it("ignore les jours futurs partout", () => {
    const s = summarizeLogtime({ [addDays(TODAY, 1)]: 999, "2026-12-31": 999, [TODAY]: 1 }, TODAY);
    expect(s.totalSeconds).toBe(1);
    expect(s.currentMonthSeconds).toBe(1);
    expect(s.activeDays).toBe(1);
    expect(s.bestDay).toEqual({ day: TODAY, seconds: 1 });
    expect(s.weekly.reduce((sum, w) => sum + w.seconds, 0)).toBe(1);
  });

  it("ignore les valeurs nulles, négatives, NaN et infinies", () => {
    const s = summarizeLogtime(
      { [ago(1)]: 0, [ago(2)]: -50, [ago(3)]: Number.NaN, [ago(4)]: Number.POSITIVE_INFINITY, [ago(5)]: 60 },
      TODAY,
    );
    expect(s.totalSeconds).toBe(60);
    expect(s.activeDays).toBe(1);
  });

  it("ignore les clés qui ne sont pas des dates", () => {
    const s = summarizeLogtime({ total: 500, "2026-12": 500, "2026-13-45": 500, [TODAY]: 3 }, TODAY);
    expect(s.totalSeconds).toBe(3);
    expect(s.activeDays).toBe(1);
  });
});

describe("summarizeLogtime - meilleur jour et jours actifs", () => {
  it("renvoie le jour le plus long", () => {
    const s = summarizeLogtime({ [ago(3)]: 100, [ago(2)]: 900, [ago(1)]: 400 }, TODAY);
    expect(s.bestDay).toEqual({ day: ago(2), seconds: 900 });
    expect(s.activeDays).toBe(3);
  });

  it("garde le premier rencontré à égalité", () => {
    const s = summarizeLogtime({ [ago(3)]: 100, [ago(2)]: 100 }, TODAY);
    expect(s.bestDay?.seconds).toBe(100);
  });
});

describe("summarizeLogtime - série", () => {
  it("compte les jours consécutifs jusqu'à aujourd'hui", () => {
    const s = summarizeLogtime({ [TODAY]: 1, [ago(1)]: 1, [ago(2)]: 1 }, TODAY);
    expect(s.currentStreakDays).toBe(3);
  });

  it("garde la série d'hier quand aujourd'hui est inactif", () => {
    const s = summarizeLogtime({ [ago(1)]: 1, [ago(2)]: 1 }, TODAY);
    expect(s.currentStreakDays).toBe(2);
  });

  it("s'arrête au premier trou", () => {
    const s = summarizeLogtime({ [TODAY]: 1, [ago(1)]: 1, [ago(3)]: 1, [ago(4)]: 1 }, TODAY);
    expect(s.currentStreakDays).toBe(2);
  });

  it("vaut 0 quand ni aujourd'hui ni hier ne sont actifs", () => {
    expect(summarizeLogtime({ [ago(2)]: 1, [ago(3)]: 1 }, TODAY).currentStreakDays).toBe(0);
  });

  it("ne compte pas un jour à 0 seconde dans la série", () => {
    expect(summarizeLogtime({ [TODAY]: 1, [ago(1)]: 0, [ago(2)]: 1 }, TODAY).currentStreakDays).toBe(1);
  });
});

describe("summarizeLogtime - répartition par semaine", () => {
  it("renvoie `weeks` semaines, de la plus ancienne à la courante, à partir du lundi", () => {
    const s = summarizeLogtime({}, TODAY, 3);
    expect(s.weekly.map((w) => w.weekStart)).toEqual(["2026-11-23", "2026-11-30", "2026-12-07"]);
  });

  it("prend 12 semaines par défaut", () => {
    expect(summarizeLogtime({}, TODAY).weekly).toHaveLength(12);
  });

  it("place la semaine courante en dernier, même quand today est un dimanche", () => {
    const s = summarizeLogtime({ "2026-12-07": 10, "2026-12-13": 5 }, "2026-12-13", 2);
    expect(s.weekly).toEqual([
      { weekStart: "2026-11-30", seconds: 0 },
      { weekStart: "2026-12-07", seconds: 15 },
    ]);
  });

  it("répartit les jours dans la bonne semaine (lundi et dimanche)", () => {
    const s = summarizeLogtime(
      { "2026-11-29": 1, "2026-11-30": 10, "2026-12-06": 100, "2026-12-07": 1000 },
      TODAY,
      2,
    );
    expect(s.weekly).toEqual([
      { weekStart: "2026-11-30", seconds: 110 },
      { weekStart: "2026-12-07", seconds: 1000 },
    ]);
  });

  it("exclut de la répartition les jours plus anciens que la fenêtre, mais pas des totaux", () => {
    const s = summarizeLogtime({ "2026-11-29": 77, [TODAY]: 3 }, TODAY, 2);
    expect(s.weekly.map((w) => w.seconds)).toEqual([0, 3]);
    expect(s.totalSeconds).toBe(80);
  });

  it("gère un changement d'année", () => {
    const s = summarizeLogtime({ "2026-12-30": 10, "2027-01-02": 20 }, "2027-01-05", 2);
    expect(s.weekly).toEqual([
      { weekStart: "2026-12-28", seconds: 30 },
      { weekStart: "2027-01-04", seconds: 0 },
    ]);
  });
});

describe("summarizeLogtime - erreurs", () => {
  it.each(["", "2026-12", "hier", "2026-13-01"])("refuse today = %j", (today) => {
    expect(() => summarizeLogtime({}, today)).toThrow(RangeError);
  });

  it.each([0, -1, 1.5, Number.NaN])("refuse weeks = %s", (weeks) => {
    expect(() => summarizeLogtime({}, TODAY, weeks)).toThrow(RangeError);
  });
});
