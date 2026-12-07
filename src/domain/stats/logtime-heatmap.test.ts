import { describe, expect, it } from "vitest";
import { heatLevel, logtimeHeatmap } from "./logtime";

// 2026-12-07 est un lundi, 2026-12-09 un mercredi, 2026-12-13 un dimanche.
const MONDAY = "2026-12-07";
const H = 3600;

describe("heatLevel", () => {
  it.each([
    [0, 0],
    [-5, 0],
    [Number.NaN, 0],
    [Number.POSITIVE_INFINITY, 0],
    [1, 1],
    [2 * H - 1, 1],
    [2 * H, 2],
    [4 * H - 1, 2],
    [4 * H, 3],
    [7 * H - 1, 3],
    [7 * H, 4],
    [20 * H, 4],
  ])("niveau pour %s secondes : %s", (seconds, level) => {
    expect(heatLevel(seconds)).toBe(level);
  });
});

describe("logtimeHeatmap", () => {
  it("produit `weeks` colonnes de 7 jours", () => {
    const grid = logtimeHeatmap({}, MONDAY, 5);
    expect(grid).toHaveLength(5);
    expect(grid.every((col) => col.length === 7)).toBe(true);
  });

  it("utilise 53 colonnes par défaut", () => {
    expect(logtimeHeatmap({}, MONDAY)).toHaveLength(53);
  });

  it("commence chaque colonne par un lundi et enchaîne les jours", () => {
    const grid = logtimeHeatmap({}, "2026-12-09", 3);
    expect(grid.map((col) => col[0].day)).toEqual(["2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(grid[2].map((c) => c.day)).toEqual([
      "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10",
      "2026-12-11", "2026-12-12", "2026-12-13",
    ]);
  });

  it("place la semaine courante en dernier, même un dimanche", () => {
    const grid = logtimeHeatmap({}, "2026-12-13", 2);
    expect(grid[1][0].day).toBe("2026-12-07");
    expect(grid[1][6].day).toBe("2026-12-13");
  });

  it("marque future les jours après aujourd'hui, pas aujourd'hui", () => {
    const last = logtimeHeatmap({}, "2026-12-09", 1)[0];
    expect(last.map((c) => c.future)).toEqual([false, false, false, true, true, true, true]);
  });

  it("ne marque aucun jour future dans les semaines passées", () => {
    const grid = logtimeHeatmap({}, "2026-12-09", 3);
    expect(grid.slice(0, 2).flat().some((c) => c.future)).toBe(false);
  });

  it("renseigne secondes et niveau d'un jour avec présence", () => {
    const grid = logtimeHeatmap({ "2026-12-08": 5 * H }, "2026-12-09", 1);
    expect(grid[0][1]).toEqual({ day: "2026-12-08", seconds: 5 * H, level: 3, future: false });
  });

  it("met secondes et niveau à 0 pour un jour sans présence", () => {
    expect(logtimeHeatmap({}, MONDAY, 1)[0][0]).toMatchObject({ seconds: 0, level: 0 });
  });

  it("ignore les données d'un jour futur", () => {
    const cell = logtimeHeatmap({ "2026-12-11": 8 * H }, "2026-12-09", 1)[0][4];
    expect(cell).toMatchObject({ day: "2026-12-11", seconds: 0, level: 0, future: true });
  });

  it("ignore les jours hors de la fenêtre", () => {
    const grid = logtimeHeatmap({ "2026-11-22": 8 * H, "2027-01-01": 8 * H }, MONDAY, 2);
    expect(grid.flat().every((c) => c.seconds === 0)).toBe(true);
  });

  it("garde le premier lundi de la fenêtre", () => {
    const grid = logtimeHeatmap({ "2026-11-30": H }, MONDAY, 2);
    expect(grid[0][0]).toMatchObject({ day: "2026-11-30", seconds: H });
  });

  it("ignore les valeurs négatives, NaN et infinies", () => {
    const grid = logtimeHeatmap(
      { "2026-12-07": -10, "2026-12-08": Number.NaN, "2026-12-09": Number.POSITIVE_INFINITY },
      "2026-12-09",
      1,
    );
    expect(grid[0].every((c) => c.seconds === 0 && c.level === 0)).toBe(true);
  });

  it("gère un passage d'année", () => {
    const grid = logtimeHeatmap({}, "2027-01-01", 2);
    expect(grid[0][0].day).toBe("2026-12-21");
    expect(grid[1][0].day).toBe("2026-12-28");
    expect(grid[1][6].day).toBe("2027-01-03");
  });

  it.each(["2026-13-01", "2026-12-7", "", "hier", "2026-02-30"])(
    "lève une RangeError pour today invalide : %s",
    (today) => {
      expect(() => logtimeHeatmap({}, today, 3)).toThrow(RangeError);
    },
  );

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "lève une RangeError pour weeks invalide : %s",
    (weeks) => {
      expect(() => logtimeHeatmap({}, MONDAY, weeks)).toThrow(RangeError);
    },
  );
});
