import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/lib/env";

/** IPv4 → /24, IPv6 → /48 : on ne garde jamais l'adresse complète. */
export function truncateIp(ip: string): string {
  const clean = ip.trim().replace(/^::ffff:/, "");
  if (clean.includes(".")) return clean.split(".").slice(0, 3).join(".") + ".0";
  if (clean.includes(":")) return clean.split(":").slice(0, 3).join(":") + "::";
  return "unknown";
}

export function hashFingerprint(parts: string[], salt: string): string {
  return createHash("sha256")
    .update(`${salt}|${parts.join("|")}`)
    .digest("hex");
}

/** Empreinte du client courant : hash(IP tronquée + navigateur + sel). */
export async function clientFingerprint(): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown";
  const ua = h.get("user-agent") ?? "";
  return hashFingerprint([truncateIp(ip), ua], env().FINGERPRINT_SALT);
}
