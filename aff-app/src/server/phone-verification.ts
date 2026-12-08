import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { PHONE_CODE_MAX_ATTEMPTS, PHONE_CODE_TTL_MINUTES } from "@/config/saspay";
import { env } from "@/lib/env";
import { db } from "@/server/db";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { sendSms } from "@/server/sms";

/**
 * Vérification du numéro de retrait par code SMS (obligatoire avant tout retrait).
 * Code à 6 chiffres, jamais stocké en clair (hash salé), valable 10 minutes, 5 essais,
 * envoi limité par compte et par numéro.
 */

function hashCode(profileId: string, phone: string, code: string): string {
  return createHash("sha256").update(`${env().FINGERPRINT_SALT}|phone-code|${profileId}|${phone}|${code}`).digest("hex");
}

export type SendCodeResult = "sent" | "rate_limited" | "no_phone" | "already_verified";

export async function sendPayoutPhoneCode(profileId: string): Promise<SendCodeResult> {
  const profile = await db.profile.findUniqueOrThrow({
    where: { id: profileId },
    select: { payoutPhone: true, payoutPhoneVerifiedAt: true },
  });
  if (!profile.payoutPhone) return "no_phone";
  if (profile.payoutPhoneVerifiedAt) return "already_verified";
  const [perProfile, windowP] = LIMITS.phoneCodePerProfile;
  const [perPhone, windowN] = LIMITS.phoneCodePerPhone;
  if (
    !(await rateLimit(`phone-code:${profileId}`, perProfile, windowP)) ||
    !(await rateLimit(`phone-code-phone:${profile.payoutPhone}`, perPhone, windowN))
  ) {
    return "rate_limited";
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  // Un seul code actif : les précédents sont invalidés.
  await db.phoneCode.updateMany({ where: { profileId, consumedAt: null }, data: { consumedAt: new Date() } });
  await db.phoneCode.create({
    data: {
      profileId,
      phone: profile.payoutPhone,
      codeHash: hashCode(profileId, profile.payoutPhone, code),
      expiresAt: new Date(Date.now() + PHONE_CODE_TTL_MINUTES * 60_000),
    },
  });
  await sendSms(
    profile.payoutPhone,
    `Affiliator : ton code de vérification est ${code}. Il expire dans ${PHONE_CODE_TTL_MINUTES} minutes. Ne le donne à personne.`,
  );
  return "sent";
}

export type CheckCodeResult = "verified" | "invalid" | "expired" | "too_many";

export async function checkPayoutPhoneCode(profileId: string, code: string): Promise<CheckCodeResult> {
  if (!/^\d{6}$/.test(code)) return "invalid";
  const profile = await db.profile.findUniqueOrThrow({ where: { id: profileId }, select: { payoutPhone: true } });
  const current = await db.phoneCode.findFirst({
    where: { profileId, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!current || !profile.payoutPhone || current.phone !== profile.payoutPhone) return "expired";
  if (current.expiresAt < new Date()) return "expired";
  if (current.attempts >= PHONE_CODE_MAX_ATTEMPTS) return "too_many";

  // L'essai est compté AVANT la comparaison (conditionnellement) : pas de course possible.
  const counted = await db.phoneCode.updateMany({
    where: { id: current.id, consumedAt: null, attempts: { lt: PHONE_CODE_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count !== 1) return "too_many";

  const expected = Buffer.from(current.codeHash, "hex");
  const given = Buffer.from(hashCode(profileId, current.phone, code), "hex");
  if (!timingSafeEqual(expected, given)) return "invalid";

  const now = new Date();
  await db.$transaction([
    db.phoneCode.update({ where: { id: current.id }, data: { consumedAt: now } }),
    db.profile.updateMany({
      where: { id: profileId, payoutPhone: current.phone },
      data: { payoutPhoneVerifiedAt: now },
    }),
    // Le numéro WhatsApp du profil est le même : il est vérifié du même coup.
    db.profile.updateMany({
      where: { id: profileId, phone: current.phone, phoneVerifiedAt: null },
      data: { phoneVerifiedAt: now },
    }),
  ]);
  return "verified";
}
