import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/config/settings";
import {
  canModerateProfile,
  changedSettings,
  disputeTransition,
  ledgerHealth,
  settingsSchema,
  suspiciousCancelRate,
  toCsv,
} from "@/lib/admin-rules";

const form = {
  platformRateBps: "1000",
  minTopup: "5 000",
  minPayout: "2000",
  defaultValidationDays: "7",
  autoReceiveHours: "72",
  shopLowBalanceAlert: "2000",
  maxOrdersPerCustomerPerDay: "5",
  saspayFeesPaidBy: "PLATFORM",
};

describe("settingsSchema", () => {
  it("accepte les espaces de milliers et convertit en entiers", () => {
    const r = settingsSchema.safeParse(form);
    expect(r.success).toBe(true);
    expect(r.data?.minTopup).toBe(5000);
  });
  it("refuse les décimales, négatifs et valeurs hors bornes", () => {
    expect(settingsSchema.safeParse({ ...form, minPayout: "2000.5" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...form, platformRateBps: "-1" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...form, platformRateBps: "9000" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...form, autoReceiveHours: "1" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...form, saspayFeesPaidBy: "CLIENT" }).success).toBe(false);
  });
});

describe("changedSettings", () => {
  it("ne garde que les clés modifiées", () => {
    const next = settingsSchema.parse({ ...form, platformRateBps: "1200" });
    expect(changedSettings(DEFAULT_SETTINGS, next)).toEqual([{ key: "platformRateBps", from: 1000, to: 1200 }]);
    expect(changedSettings(DEFAULT_SETTINGS, settingsSchema.parse(form))).toEqual([]);
  });
});

describe("disputeTransition", () => {
  it("en faveur de l'affilié : validée et payée", () => {
    expect(disputeTransition("affiliate")).toEqual({
      dispute: "RESOLVED_AFFILIATE",
      order: "VALIDATED",
      commission: "AVAILABLE",
      ledger: "validate",
    });
  });
  it("en faveur de la boutique : annulée et rendue", () => {
    expect(disputeTransition("shop")).toEqual({
      dispute: "RESOLVED_SHOP",
      order: "CANCELLED",
      commission: "RELEASED",
      ledger: "release",
    });
  });
});

describe("canModerateProfile", () => {
  it("interdit de se viser soi-même ou un autre admin", () => {
    expect(canModerateProfile("a", { id: "a", roles: ["AFFILIATE"] })).toBe(false);
    expect(canModerateProfile("a", { id: "b", roles: ["ADMIN"] })).toBe(false);
    expect(canModerateProfile("a", { id: "b", roles: ["SHOP", "AFFILIATE"] })).toBe(true);
  });
});

describe("ledgerHealth", () => {
  it("équilibré quand somme = 0 et soldes = lignes", () => {
    const h = ledgerHealth({
      sum: 0,
      accounts: [
        { id: "x", balance: 500 },
        { id: "y", balance: -500 },
        { id: "z", balance: 0 },
      ],
      lineSums: [
        { accountId: "x", sum: 500 },
        { accountId: "y", sum: -500 },
      ],
    });
    expect(h).toEqual({ balanced: true, sum: 0, mismatches: [] });
  });
  it("signale la somme non nulle et les soldes incohérents", () => {
    const h = ledgerHealth({ sum: 10, accounts: [{ id: "x", balance: 20 }], lineSums: [{ accountId: "x", sum: 10 }] });
    expect(h.balanced).toBe(false);
    expect(h.mismatches).toEqual(["x"]);
  });
});

describe("toCsv", () => {
  it("BOM, point-virgule, guillemets échappés, CRLF", () => {
    const csv = toCsv([
      ["a", "b;c", 'il dit "oui"'],
      [1, -500, null],
    ]);
    expect(csv).toBe('﻿a;"b;c";"il dit ""oui"""\r\n1;-500;\r\n');
  });
  it("neutralise les formules dans les cellules texte", () => {
    expect(toCsv([["=HYPERLINK(1)", "+1", "-2", "@x"]])).toBe("﻿'=HYPERLINK(1);'+1;'-2;'@x\r\n");
  });
});

describe("suspiciousCancelRate", () => {
  it("exige assez de commandes et un taux élevé", () => {
    expect(suspiciousCancelRate(4, 4)).toBe(false);
    expect(suspiciousCancelRate(10, 5)).toBe(true);
    expect(suspiciousCancelRate(10, 4)).toBe(false);
  });
});
