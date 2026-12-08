import { describe, expect, it } from "vitest";
import { computeCommission } from "@/lib/commission";
import { slugCandidate, slugify } from "@/lib/slug";
import { formatDelay, trustSummary } from "@/lib/trust";

describe("slugify", () => {
  it("retire accents et ponctuation", () => {
    expect(slugify("Akwaba Style")).toBe("akwaba-style");
    expect(slugify("  Élégance & Co.  ")).toBe("elegance-et-co");
    expect(slugify("Chez Ama’s — Lomé!")).toBe("chez-ama-s-lome");
  });
  it("garantit 3 caractères minimum", () => {
    expect(slugify("A").length).toBeGreaterThanOrEqual(3);
    expect(slugify("!!!")).toBe("boutique");
  });
  it("limite à 40 caractères sans tiret final", () => {
    const s = slugify("a".repeat(39) + " b c");
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith("-")).toBe(false);
  });
  it("propose des variantes numérotées", () => {
    expect(slugCandidate("akwaba", 0)).toBe("akwaba");
    expect(slugCandidate("akwaba", 1)).toBe("akwaba-2");
    expect(slugCandidate("x".repeat(40), 2)).toHaveLength(40);
  });
});

describe("computeCommission", () => {
  it("pourcentage arrondi à l'inférieur, part plateforme au supérieur", () => {
    expect(computeCommission({ type: "PERCENT", value: 12 }, 15000, 1, 1000)).toEqual({
      affiliateAmount: 1800,
      platformFee: 180,
      total: 1980,
    });
    expect(computeCommission({ type: "PERCENT", value: 7 }, 999, 3, 1000)).toEqual({
      affiliateAmount: 209, // floor(2997 × 0,07 = 209,79)
      platformFee: 21, // ceil(20,9)
      total: 230,
    });
  });
  it("montant fixe multiplié par la quantité", () => {
    expect(computeCommission({ type: "FIXED", value: 2500 }, 80000, 2, 1000)).toEqual({
      affiliateAmount: 5000,
      platformFee: 500,
      total: 5500,
    });
  });
  it("refuse les valeurs invalides", () => {
    expect(() => computeCommission({ type: "PERCENT", value: 101 }, 1000, 1, 1000)).toThrow();
    expect(() => computeCommission({ type: "FIXED", value: 100 }, 1000, 0, 1000)).toThrow();
    expect(() => computeCommission({ type: "FIXED", value: 1.5 }, 1000, 1, 1000)).toThrow();
  });
});

describe("trustSummary", () => {
  it("boutique nouvelle sous 3 commandes terminées", () => {
    expect(trustSummary({ validated: 2, closed: 2, disputes: 0, avgConfirmHours: null }).isNew).toBe(true);
  });
  it("calcule le pourcentage arrondi", () => {
    const s = trustSummary({ validated: 29, closed: 30, disputes: 1, avgConfirmHours: 2.04 });
    expect(s).toEqual({ validatedRate: 97, avgConfirmHours: 2, disputes: 1, isNew: false });
  });
  it("formate les délais", () => {
    expect(formatDelay(0.5)).toBe("30 min");
    expect(formatDelay(5.4)).toBe("5 h");
    expect(formatDelay(60)).toBe("2,5 j");
  });
});

import { nextMembershipStatus } from "@/lib/membership";

describe("nextMembershipStatus", () => {
  it("accepte ou refuse une demande", () => {
    expect(nextMembershipStatus("PENDING", "accept")).toBe("ACCEPTED");
    expect(nextMembershipStatus("PENDING", "reject")).toBe("REJECTED");
  });
  it("exclut puis réintègre un affilié actif", () => {
    expect(nextMembershipStatus("ACCEPTED", "exclude")).toBe("EXCLUDED");
    expect(nextMembershipStatus("EXCLUDED", "reinstate")).toBe("ACCEPTED");
  });
  it("refuse les transitions incohérentes", () => {
    expect(nextMembershipStatus("ACCEPTED", "reject")).toBeNull();
    expect(nextMembershipStatus("EXCLUDED", "accept")).toBeNull();
    expect(nextMembershipStatus("REJECTED", "reinstate")).toBeNull();
  });
});
