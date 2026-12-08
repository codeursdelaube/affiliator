import { afterEach, describe, expect, it, vi } from "vitest";
import { validateEnv } from "./env";

const valid = {
  NODE_ENV: "development",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  APP_CURRENCY: "XOF",
  SUPABASE_URL: "https://exemple.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
  DATABASE_URL: "postgresql://u:p@h:6543/db",
  DIRECT_URL: "postgresql://u:p@h:5432/db",
  SASPAY_API_BASE_URL: "https://sandbox-api.saspay.me",
  SASPAY_SECRET_KEY: "sk",
  SASPAY_WEBHOOK_SECRET: "whsec",
  CRON_SECRET: "0123456789abcdef",
  FINGERPRINT_SALT: "0123456789abcdef",
};

afterEach(() => vi.unstubAllEnvs());

function stub(values: Record<string, string | undefined>) {
  for (const [k, v] of Object.entries(values)) vi.stubEnv(k, v);
}

describe("validateEnv", () => {
  it("accepte une configuration complète", () => {
    stub(valid);
    expect(validateEnv().APP_CURRENCY).toBe("XOF");
  });

  it("refuse de démarrer si une variable obligatoire manque", () => {
    stub({ ...valid, SUPABASE_SECRET_KEY: undefined });
    expect(() => validateEnv()).toThrow(/SUPABASE_SECRET_KEY/);
  });

  it("traite une variable vide comme absente", () => {
    stub({ ...valid, SASPAY_SECRET_KEY: "", DATABASE_URL: "" });
    expect(() => validateEnv()).toThrow(/DATABASE_URL/);
  });

  it("refuse l'hôte de production SasPay hors production", () => {
    stub({ ...valid, SASPAY_API_BASE_URL: "https://api.saspay.me" });
    expect(() => validateEnv()).toThrow(/sandbox/);
  });
});
