import { describe, expect, it } from "vitest";
import {
  bucketize,
  bucketSize,
  changePercent,
  fillDays,
  niceMax,
  parseActivityPeriod,
  periodStart,
  ratePercent,
  sum,
} from "@/lib/activity-stats";

describe("statistiques d'activité", () => {
  const now = new Date("2026-12-09T15:30:00Z");

  it("période : 7, 30 ou 90 jours, 30 par défaut", () => {
    expect(parseActivityPeriod("7")).toBe(7);
    expect(parseActivityPeriod("90")).toBe(90);
    expect(parseActivityPeriod("12")).toBe(30);
    expect(parseActivityPeriod(undefined)).toBe(30);
  });

  it("le début de période inclut aujourd'hui", () => {
    expect(periodStart(now, 7).toISOString()).toBe("2026-12-03T00:00:00.000Z");
    expect(periodStart(now, 1).toISOString()).toBe("2026-12-09T00:00:00.000Z");
  });

  it("complète les jours sans activité par 0", () => {
    const pts = fillDays([{ day: "2026-12-05", value: 3 }, { day: "2026-12-09", value: 2 }], periodStart(now, 7), 7);
    expect(pts.map((p) => p.value)).toEqual([0, 0, 3, 0, 0, 0, 2]);
    expect(pts[0].day).toBe("2026-12-03");
    expect(sum(pts)).toBe(5);
  });

  it("traverse les fins de mois", () => {
    const pts = fillDays([], new Date("2026-11-29T00:00:00Z"), 4);
    expect(pts.map((p) => p.day)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
  });

  it("évolution et taux", () => {
    expect(changePercent(15, 10)).toBe(50);
    expect(changePercent(5, 10)).toBe(-50);
    expect(changePercent(5, 0)).toBeNull();
    expect(ratePercent(3, 40)).toBe(7.5);
    expect(ratePercent(1, 0)).toBeNull();
  });

  it("graduation ronde", () => {
    expect(niceMax(0)).toBe(2);
    expect(niceMax(2)).toBe(2);
    expect(niceMax(3)).toBe(5);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(12)).toBe(20);
    expect(niceMax(130)).toBe(200);
    expect(niceMax(45_000)).toBe(50_000);
  });

  it("90 jours regroupés par semaine, sans perdre de valeur", () => {
    const pts = fillDays([{ day: "2026-12-09", value: 4 }], periodStart(now, 90), 90);
    expect(bucketSize(90)).toBe(7);
    expect(bucketSize(30)).toBe(1);
    const weeks = bucketize(pts, 7);
    expect(weeks).toHaveLength(13);
    expect(weeks.at(-1)).toMatchObject({ end: "2026-12-09", value: 4 });
    expect(weeks.reduce((n, w) => n + w.value, 0)).toBe(4);
  });
});
