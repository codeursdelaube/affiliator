import { describe, expect, it } from "vitest";
import {
  ageOn,
  canWithdrawByAge,
  homeForRoles,
  isProfileComplete,
  promoCodeBase,
  promoCodeCandidate,
  safeNext,
} from "@/lib/profile-rules";

describe("âge", () => {
  const today = new Date("2026-12-08");
  it("calcule l'âge révolu", () => {
    expect(ageOn(new Date("2008-12-08"), today)).toBe(18);
    expect(ageOn(new Date("2008-12-09"), today)).toBe(17);
  });
  it("bloque le retrait avant 18 ans ou sans date de naissance", () => {
    expect(canWithdrawByAge(new Date("2008-12-09"), today)).toBe(false);
    expect(canWithdrawByAge(null, today)).toBe(false);
    expect(canWithdrawByAge(new Date("2000-01-01"), today)).toBe(true);
  });
});

describe("code promo", () => {
  it("part du prénom, sans accents", () => {
    expect(promoCodeBase("Koffi Mensah")).toBe("KOFFI");
    expect(promoCodeBase("  Aïcha Koné")).toBe("AICHA");
    expect(promoCodeBase("Jo")).toBe("JOA");
    expect(promoCodeBase("Maximilienne Dupont")).toBe("MAXIMILI");
  });
  it("propose KOFFI10 puis des variantes à 2 chiffres", () => {
    expect(promoCodeCandidate("KOFFI", 0)).toBe("KOFFI10");
    expect(promoCodeCandidate("KOFFI", 1, () => 0)).toBe("KOFFI11");
    expect(promoCodeCandidate("KOFFI", 2, () => 0.999)).toBe("KOFFI99");
  });
});

describe("redirections", () => {
  it("n'accepte que les chemins internes connus", () => {
    expect(safeNext("/affilie/profil")).toBe("/affilie/profil");
    expect(safeNext("/boutique")).toBe("/boutique");
    expect(safeNext("//evil.com")).toBeNull();
    expect(safeNext("https://evil.com")).toBeNull();
    expect(safeNext("/api/webhooks/saspay")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
  it("choisit l'espace d'arrivée selon les rôles", () => {
    expect(homeForRoles(["AFFILIATE", "SHOP"])).toBe("/boutique");
    expect(homeForRoles(["AFFILIATE"])).toBe("/affilie");
    expect(homeForRoles(["ADMIN"])).toBe("/admin");
    expect(homeForRoles([])).toBe("/bienvenue");
  });
});

describe("profil complet", () => {
  it("exige nom, numéro, rôle et charte", () => {
    const base = {
      fullName: "Koffi",
      phone: "+22890000021" as string | null,
      roles: ["AFFILIATE"] as const,
      charterAcceptedAt: new Date(),
    };
    expect(isProfileComplete(base)).toBe(true);
    expect(isProfileComplete({ ...base, fullName: " " })).toBe(false);
    expect(isProfileComplete({ ...base, roles: [] })).toBe(false);
    expect(isProfileComplete({ ...base, charterAcceptedAt: null })).toBe(false);
    expect(isProfileComplete({ ...base, phone: null })).toBe(false);
  });
});
