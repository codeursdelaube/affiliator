import { describe, expect, it } from "vitest";
import {
  catalogAction,
  earnPerUnit,
  initialMembershipStatus,
  parseCatalogSort,
  shareMessage,
  sortCatalog,
  whatsappShareUrl,
} from "@/lib/affiliate";

describe("gain affiché", () => {
  it("pourcentage arrondi à l'inférieur, montant fixe tel quel", () => {
    expect(earnPerUnit({ type: "PERCENT", value: 10 }, 15_999, 1000)).toBe(1599);
    expect(earnPerUnit({ type: "FIXED", value: 2500 }, 15_000, 1000)).toBe(2500);
  });
  it("règle invalide ⇒ 0 au lieu d'une erreur", () => {
    expect(earnPerUnit({ type: "PERCENT", value: 0 }, 10_000, 1000)).toBe(0);
  });
});

describe("tri du catalogue", () => {
  const day = (d: number) => new Date(Date.UTC(2026, 11, d));
  const items = [
    { id: "a", earn: 1000, price: 10_000, createdAt: day(1) },
    { id: "b", earn: 3000, price: 30_000, createdAt: day(2) },
    { id: "c", earn: 1000, price: 5_000, createdAt: day(3) },
  ];
  it("meilleure commission d'abord, puis le plus récent", () => {
    expect(sortCatalog(items, "commission").map((i) => i.id)).toEqual(["b", "c", "a"]);
  });
  it("nouveautés et prix croissant", () => {
    expect(sortCatalog(items, "recent").map((i) => i.id)).toEqual(["c", "b", "a"]);
    expect(sortCatalog(items, "price-asc").map((i) => i.id)).toEqual(["c", "a", "b"]);
  });
  it("ne modifie pas la liste reçue", () => {
    sortCatalog(items, "price-asc");
    expect(items[0]?.id).toBe("a");
  });
  it("tri inconnu ⇒ commission", () => {
    expect(parseCatalogSort("n'importe quoi")).toBe("commission");
    expect(parseCatalogSort("recent")).toBe("recent");
  });
});

describe("adhésion", () => {
  it("action selon le statut", () => {
    expect(catalogAction(null)).toBe("join");
    expect(catalogAction("PENDING")).toBe("pending");
    expect(catalogAction("ACCEPTED")).toBe("share");
    expect(catalogAction("REJECTED")).toBe("blocked");
    expect(catalogAction("EXCLUDED")).toBe("blocked");
  });
  it("programme sur approbation ⇒ en attente", () => {
    expect(initialMembershipStatus(true)).toBe("PENDING");
    expect(initialMembershipStatus(false)).toBe("ACCEPTED");
  });
});

describe("partage", () => {
  it("texte avec lien et code promo, encodé pour WhatsApp", () => {
    const text = shareMessage({
      title: "Sac en osier",
      price: "15 000 FCFA",
      shopName: "Akwaba Style",
      link: "https://affiliator-tg.vercel.app/p/k7Qx2mWa",
      promoCode: "KOFFI10",
    });
    expect(text).toContain("https://affiliator-tg.vercel.app/p/k7Qx2mWa");
    expect(text).toContain("KOFFI10");
    expect(whatsappShareUrl(text)).toMatch(/^https:\/\/wa\.me\/\?text=Sac%20en%20osier/);
  });
  it("sans code promo, pas de ligne de code", () => {
    const text = shareMessage({ title: "T", price: "1 FCFA", shopName: "S", link: "L" });
    expect(text).not.toContain("code");
  });
});
