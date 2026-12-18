import { describe, expect, it } from "vitest";
import { COUNTRY_VIEW, resolveShopCoords } from "@/lib/geo";
import { countryOfPhone } from "@/lib/phone";

describe("pays et géolocalisation des boutiques", () => {
  it("déduit le pays depuis le numéro E.164 de l'affilié ou de la boutique", () => {
    expect(countryOfPhone("+22890123456").code).toBe("TG");
    expect(countryOfPhone("+2290190123456").code).toBe("BJ");
    expect(countryOfPhone("+2250712345678").code).toBe("CI");
    expect(countryOfPhone(null).code).toBe("TG");
  });

  it("positionne une boutique dans la bonne zone géographique selon son pays et sa ville", () => {
    const [cotonouLat, cotonouLng] = resolveShopCoords("BJ", "Cotonou", "shop_1");
    expect(cotonouLat).toBeGreaterThan(6);
    expect(cotonouLat).toBeLessThan(7);
    expect(cotonouLng).toBeGreaterThan(2);
    expect(cotonouLng).toBeLessThan(3);

    const [karaLat, karaLng] = resolveShopCoords("TG", "Kara", "shop_2");
    expect(karaLat).toBeGreaterThan(9);
    expect(karaLat).toBeLessThan(10);
    expect(karaLng).toBeGreaterThan(1);
    expect(karaLng).toBeLessThan(2);
  });

  it("retombe sur la capitale du pays si la ville est inconnue et sépare deux boutiques de la même ville", () => {
    const a = resolveShopCoords("BJ", "Ville Inconnue", "shop_a");
    const b = resolveShopCoords("BJ", "Ville Inconnue", "shop_b");
    expect(a).not.toEqual(b);
    expect(COUNTRY_VIEW.BJ.center).toBeDefined();
  });
});
