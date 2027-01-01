import { describe, expect, it } from "vitest";
import {
  AFFILIATE_TIPS,
  isNewYearDay,
  isSafeInternalHref,
  newYearDedupeKey,
  newYearMessage,
  SHOP_TIPS,
  threeDayBucket,
  weekKey,
} from "@/lib/notifications";

describe("règles de notifications et rappels", () => {
  it("autorise uniquement les liens internes sûrs", () => {
    expect(isSafeInternalHref("/boutique/produits/nouveau")).toBe(true);
    expect(isSafeInternalHref("/affilie/catalogue")).toBe(true);
    expect(isSafeInternalHref("https://evil.example")).toBe(false);
    expect(isSafeInternalHref("//evil.example")).toBe(false);
    expect(isSafeInternalHref("")).toBe(false);
  });

  it("produit une clé de semaine et une fenêtre anti-spam de 3 jours stables", () => {
    const d1 = new Date("2026-12-27T10:00:00Z");
    const d2 = new Date("2026-12-27T20:00:00Z");
    expect(weekKey(d1)).toMatch(/^\d{4}-W\d{2}$/);
    expect(weekKey(d1)).toBe(weekKey(d2));
    expect(threeDayBucket(d1)).toBe(threeDayBucket(d2));
  });

  it("contient des astuces valides avec des liens internes sûrs", () => {
    expect(SHOP_TIPS.length).toBeGreaterThanOrEqual(3);
    expect(AFFILIATE_TIPS.length).toBeGreaterThanOrEqual(3);
    for (const tip of [...SHOP_TIPS, ...AFFILIATE_TIPS]) {
      expect(tip.title.length).toBeGreaterThan(3);
      expect(tip.body.length).toBeGreaterThan(10);
      expect(isSafeInternalHref(tip.href)).toBe(true);
    }
  });

  it("déclenche les vœux uniquement le 1er janvier avec une clé unique par an", () => {
    expect(isNewYearDay(new Date("2027-01-01T00:00:00Z"))).toBe(true);
    expect(isNewYearDay(new Date("2027-01-01T23:59:59Z"))).toBe(true);
    expect(isNewYearDay(new Date("2027-01-02T00:00:00Z"))).toBe(false);
    expect(isNewYearDay(new Date("2026-12-31T23:59:59Z"))).toBe(false);
    expect(newYearDedupeKey("user-1", 2027)).toBe("new-year:user-1:2027");
    expect(newYearMessage(2027).title).toBe("Bonne année 2027");
    expect(newYearMessage(2028).body).toContain("2028");
  });
});
