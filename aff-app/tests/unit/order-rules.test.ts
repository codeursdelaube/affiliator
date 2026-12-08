import { describe, expect, it } from "vitest";
import { assertBalanced, netByAccount } from "@/lib/ledger-rules";
import {
  canShopAct,
  chooseAttribution,
  customerOrderMessage,
  isBot,
  normalizePromoCode,
  shopActions,
  stepIndex,
  whatsappTo,
} from "@/lib/orders";

const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

describe("isBot", () => {
  it("laisse passer un vrai navigateur mobile, y compris un téléphone Cubot", () => {
    expect(isBot(CHROME_ANDROID)).toBe(false);
    expect(isBot("Mozilla/5.0 (Linux; Android 9; CUBOT X19) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36")).toBe(false);
  });
  it("reconnaît les aperçus de liens et robots", () => {
    expect(isBot("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(isBot("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)")).toBe(true);
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("TelegramBot (like TwitterBot)")).toBe(true);
    expect(isBot("curl/8.4.0")).toBe(true);
  });
  it("considère un user-agent absent ou trop court comme un robot", () => {
    expect(isBot(null)).toBe(true);
    expect(isBot("")).toBe(true);
    expect(isBot("x")).toBe(true);
  });
});

describe("normalizePromoCode", () => {
  it("retire les espaces et met en majuscules", () => {
    expect(normalizePromoCode(" koffi 10 ")).toBe("KOFFI10");
    expect(normalizePromoCode("")).toBeNull();
    expect(normalizePromoCode(undefined)).toBeNull();
  });
});

describe("chooseAttribution", () => {
  const promo = { affiliateId: "a", source: "PROMO_CODE" as const };
  const cookie = { affiliateId: "b", source: "LINK" as const };
  const phones = { a: ["+22890000001"], b: ["+22890000002", null] };

  it("code promo > cookie > aucune", () => {
    expect(chooseAttribution({ promo, cookie, customerPhone: "+22899999999", affiliatePhones: phones })).toEqual(promo);
    expect(chooseAttribution({ promo: null, cookie, customerPhone: "+22899999999", affiliatePhones: phones })).toEqual(
      cookie,
    );
    expect(chooseAttribution({ promo: null, cookie: null, customerPhone: "+22899999999", affiliatePhones: phones })).toBeNull();
  });
  it("auto-achat : le client a le numéro de l'affilié ⇒ pas de commission", () => {
    expect(chooseAttribution({ promo, cookie, customerPhone: "+22890000001", affiliatePhones: phones })).toBeNull();
    expect(chooseAttribution({ promo: null, cookie, customerPhone: "+22890000002", affiliatePhones: phones })).toBeNull();
  });
});

describe("transitions de commande", () => {
  it("la boutique confirme une nouvelle commande, livre une confirmée", () => {
    expect(canShopAct("NEW", "confirm")).toBe(true);
    expect(canShopAct("CONFIRMED", "confirm")).toBe(false);
    expect(canShopAct("CONFIRMED", "deliver")).toBe(true);
    expect(canShopAct("NEW", "deliver")).toBe(false);
  });
  it("annulation possible avant la réception seulement", () => {
    expect(canShopAct("NEW", "cancel")).toBe(true);
    expect(canShopAct("DELIVERED", "cancel")).toBe(true);
    expect(canShopAct("RECEIVED", "cancel")).toBe(false);
    expect(canShopAct("VALIDATED", "cancel")).toBe(false);
    expect(canShopAct("DISPUTED", "cancel")).toBe(false);
  });
  it("actions proposées, l'action principale en premier", () => {
    expect(shopActions("NEW")).toEqual(["confirm", "cancel"]);
    expect(shopActions("CONFIRMED")).toEqual(["deliver", "cancel"]);
    expect(shopActions("VALIDATED")).toEqual([]);
  });
  it("étape atteinte dans la frise", () => {
    expect(stepIndex("NEW")).toBe(0);
    expect(stepIndex("VALIDATED")).toBe(4);
    expect(stepIndex("CANCELLED")).toBe(-1);
  });
});

describe("messages WhatsApp", () => {
  it("message de commande et lien wa.me encodé", () => {
    const text = customerOrderMessage({
      shopName: "Mode Ama",
      number: "CMD-7K2F9Q",
      title: "Robe wax",
      quantity: 2,
      total: "30 000 FCFA",
      customerName: "Kossi",
      city: "Lomé",
    });
    expect(text).toContain("CMD-7K2F9Q");
    expect(whatsappTo("+22890123456", "a b")).toBe("https://wa.me/22890123456?text=a%20b");
  });
});

describe("grand livre : règles", () => {
  it("accepte une transaction équilibrée", () => {
    expect(() =>
      assertBalanced([
        { accountId: "shop", amount: -1100 },
        { accountId: "aff", amount: 1000 },
        { accountId: "platform", amount: 100 },
      ]),
    ).not.toThrow();
  });
  it("refuse une somme ≠ 0, un montant nul, décimal ou une seule ligne", () => {
    expect(() => assertBalanced([{ accountId: "a", amount: -10 }, { accountId: "b", amount: 9 }])).toThrow();
    expect(() => assertBalanced([{ accountId: "a", amount: 0 }, { accountId: "b", amount: 0 }])).toThrow();
    expect(() => assertBalanced([{ accountId: "a", amount: -1.5 }, { accountId: "b", amount: 1.5 }])).toThrow();
    expect(() => assertBalanced([{ accountId: "a", amount: 10 }])).toThrow();
  });
  it("calcule la variation nette par compte", () => {
    const net = netByAccount([
      { accountId: "a", amount: -10 },
      { accountId: "b", amount: 4 },
      { accountId: "b", amount: 6 },
    ]);
    expect(net.get("a")).toBe(-10);
    expect(net.get("b")).toBe(10);
  });
});
