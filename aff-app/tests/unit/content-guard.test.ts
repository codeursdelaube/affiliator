import { describe, expect, it } from "vitest";
import { findContactInfo } from "@/lib/content-guard";
import { chooseAttribution } from "@/lib/orders";

describe("garde anti-contournement des textes produits", () => {
  it("autorise un texte produit normal", () => {
    expect(findContactInfo("Baskets légères pointure 38 à 44, livraison rapide.")).toBeNull();
    expect(findContactInfo("Crème hydratante beurre de karité 150 ml")).toBeNull();
  });

  it("bloque les numéros de téléphone même obfusqués", () => {
    expect(findContactInfo("Appelez le 90 12 34 56")).toBe("phone");
    expect(findContactInfo("Contact +228 90-12-34-56")).toBe("phone");
    expect(findContactInfo("2290190123456")).toBe("phone");
  });

  it("bloque liens, emails, whatsapp et @handles", () => {
    expect(findContactInfo("Voir https://example.com")).toBe("link");
    expect(findContactInfo("wa.me/22890123456")).toBe("link");
    expect(findContactInfo("Écris sur test@gmail.com")).toBe("email");
    expect(findContactInfo("Disponible sur WhatsApp uniquement")).toBe("whatsapp");
    expect(findContactInfo("Suivez @maboutique")).toBe("handle");
  });
});

describe("attribution avec liaison numéro client 30 j", () => {
  it("respecte la priorité code > cookie > numéro lié", () => {
    expect(
      chooseAttribution({
        promo: { affiliateId: "a1", source: "PROMO_CODE" },
        cookie: { affiliateId: "a2", source: "LINK" },
        phoneBinding: { affiliateId: "a3", source: "LINK" },
        customerPhone: "+22890000099",
        affiliatePhones: {},
      }),
    ).toEqual({ affiliateId: "a1", source: "PROMO_CODE" });

    expect(
      chooseAttribution({
        promo: null,
        cookie: { affiliateId: "a2", source: "LINK" },
        phoneBinding: { affiliateId: "a3", source: "LINK" },
        customerPhone: "+22890000099",
        affiliatePhones: {},
      }),
    ).toEqual({ affiliateId: "a2", source: "LINK" });

    expect(
      chooseAttribution({
        promo: null,
        cookie: null,
        phoneBinding: { affiliateId: "a3", source: "LINK" },
        customerPhone: "+22890000099",
        affiliatePhones: {},
      }),
    ).toEqual({ affiliateId: "a3", source: "LINK" });
  });

  it("interdit l'auto-affiliation même via la liaison numéro", () => {
    expect(
      chooseAttribution({
        promo: null,
        cookie: null,
        phoneBinding: { affiliateId: "a3", source: "LINK" },
        customerPhone: "+22890000099",
        affiliatePhones: { a3: ["+22890000099"] },
      }),
    ).toBeNull();
  });
});
