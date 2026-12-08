import { z } from "zod";
import { DEFAULT_COUNTRY, toE164 } from "@/lib/phone";

/** Moyen de réponse saisi sur la page Contact : email (minuscules) ou numéro E.164 ; sinon null. */
export function normalizeContact(v: string): string | null {
  const value = v.trim();
  if (value.includes("@")) return z.email().safeParse(value).success ? value.toLowerCase() : null;
  if (value.startsWith("+") || value.startsWith("00")) {
    const digits = value.replace(/[\s.\-()]/g, "").replace(/^00/, "+");
    return /^\+\d{8,15}$/.test(digits) ? digits : null;
  }
  return toE164(DEFAULT_COUNTRY, value);
}
