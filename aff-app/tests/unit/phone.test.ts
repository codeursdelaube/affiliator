import { describe, expect, it } from "vitest";
import { formatPhone, isSupportedE164, maskPhone, toE164 } from "@/lib/phone";

describe("toE164", () => {
  it("normalise un numéro togolais saisi avec espaces", () => {
    expect(toE164("TG", "90 12 34 56")).toBe("+22890123456");
  });
  it("accepte l'indicatif tapé en tête (+228, 00228, 228)", () => {
    expect(toE164("TG", "+228 90 12 34 56")).toBe("+22890123456");
    expect(toE164("TG", "00228-90-12-34-56")).toBe("+22890123456");
    expect(toE164("TG", "22890123456")).toBe("+22890123456");
  });
  it("refuse une longueur incorrecte ou des lettres", () => {
    expect(toE164("TG", "9012345")).toBeNull();
    expect(toE164("TG", "90 12 34 5a")).toBeNull();
    expect(toE164("XX", "90123456")).toBeNull();
  });
  it("gère les numéros à 10 chiffres (Côte d'Ivoire)", () => {
    expect(toE164("CI", "07 12 34 56 78")).toBe("+2250712345678");
  });
});

describe("affichage", () => {
  it("formate et masque", () => {
    expect(formatPhone("+22890123456")).toBe("+228 90 12 34 56");
    expect(maskPhone("+22890123456")).toBe("+228 •• •• 34 56");
  });
  it("reconnaît un E.164 pris en charge", () => {
    expect(isSupportedE164("+22890123456")).toBe(true);
    expect(isSupportedE164("+33612345678")).toBe(false);
  });
});
