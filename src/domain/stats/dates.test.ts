import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isDay, startOfWeek, toDay } from "./dates";

describe("startOfWeek", () => {
  it("renvoie le jour même pour un lundi", () => {
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07");
  });

  it("renvoie le lundi précédent pour un dimanche", () => {
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07");
  });

  it("renvoie le lundi pour un mercredi", () => {
    expect(startOfWeek("2026-12-09")).toBe("2026-12-07");
  });

  it("passe sur l'année précédente quand la semaine est à cheval", () => {
    expect(startOfWeek("2027-01-01")).toBe("2026-12-28");
  });
});

describe("autres fonctions de date", () => {
  it("isDay accepte une date valide et refuse le reste", () => {
    expect(isDay("2026-02-28")).toBe(true);
    expect(isDay("2026-13-01")).toBe(false);
    expect(isDay("2026-1-1")).toBe(false);
    expect(isDay("2026-12-07T00:00:00Z")).toBe(false);
    expect(isDay("")).toBe(false);
  });

  it("toDay renvoie le jour UTC", () => {
    expect(toDay(new Date("2026-12-07T23:59:59Z"))).toBe("2026-12-07");
  });

  it("addDays gère les changements de mois et d'année", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-07", 0)).toBe("2026-12-07");
  });

  it("daysBetween est signé", () => {
    expect(daysBetween("2026-12-01", "2026-12-07")).toBe(6);
    expect(daysBetween("2026-12-07", "2026-12-01")).toBe(-6);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
});
