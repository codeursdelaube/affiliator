import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { PHONE_CODE_MAX_ATTEMPTS, PHONE_CODE_TTL_MINUTES } from "@/config/saspay";
import { env } from "@/lib/env";
import { db } from "@/server/db";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { sendSms } from "@/server/sms";

/**
 * Vérification du numéro de retrait : code SMS (Brevo) ou code envoyé par l'affilié sur WhatsApp.
 * Facultative : un numéro non vérifié fait passer le premier retrait par la validation d'un admin.
 * Code à 6 chiffres, jamais stocké en clair (hash salé), valable 10 minutes, 5 essais,
 * envoi limité par compte et par numéro.
 */

function hashCode(profileId: string, phone: string, code: string): string {
  return createHash("sha256").update(`${env().FINGERPRINT_SALT}|phone-code|${profileId}|${phone}|${code}`).digest("hex");
}

export type SendCodeResult = "sent" | "rate_limited" | "no_phone" | "already_verified";

/** Nouveau code pour le numéro de retrait (les précédents sont invalidés) ; null si refusé. */
async function issueCode(
  profileId: string,
  channel: "sms" | "whatsapp",
): Promise<{ code: string; phone: string } | Exclude<SendCodeResult, "sent">> {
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
      channel,
      codeHash: hashCode(profileId, profile.payoutPhone, code),
      expiresAt: new Date(Date.now() + PHONE_CODE_TTL_MINUTES * 60_000),
    },
  });
  return { code, phone: profile.payoutPhone };
}

export async function sendPayoutPhoneCode(profileId: string): Promise<SendCodeResult> {
  const issued = await issueCode(profileId, "sms");
  if (typeof issued === "string") return issued;
  await sendSms(
    issued.phone,
    `Affiliator : ton code de vérification est ${issued.code}. Il expire dans ${PHONE_CODE_TTL_MINUTES} minutes. Ne le donne à personne.`,
  );
  return "sent";
}

/** Code à envoyer PAR l'affilié depuis son numéro (WhatsApp) : renvoyé à la page, jamais envoyé. */
export async function issueWhatsappCode(
  profileId: string,
): Promise<{ code: string } | Exclude<SendCodeResult, "sent">> {
  const issued = await issueCode(profileId, "whatsapp");
  return typeof issued === "string" ? issued : { code: issued.code };
}

/** Marque le numéro vérifié (et le numéro WhatsApp du profil s'il est identique). */
async function markVerified(codeId: string, profileId: string, phone: string): Promise<void> {
  const now = new Date();
  await db.$transaction([
    db.phoneCode.update({ where: { id: codeId }, data: { consumedAt: now } }),
    db.profile.updateMany({ where: { id: profileId, payoutPhone: phone }, data: { payoutPhoneVerifiedAt: now } }),
    db.profile.updateMany({
      where: { id: profileId, phone, phoneVerifiedAt: null },
      data: { phoneVerifiedAt: now },
    }),
  ]);
}

/**
 * Code reçu par WhatsApp depuis `from` (E.164, garanti par Meta). Le code ne vaut que pour un compte
 * dont le numéro de retrait est exactement l'expéditeur. Renvoie l'id du profil vérifié, sinon null.
 */
export async function confirmWhatsappCode(from: string, code: string): Promise<string | null> {
  if (!/^\d{6}$/.test(code)) return null;
  if (!(await rateLimit(`wa-verify:${from}`, 10, 60 * 60))) return null;
  const candidates = await db.phoneCode.findMany({
    where: {
      phone: from,
      channel: "whatsapp",
      consumedAt: null,
      expiresAt: { gt: new Date() },
      attempts: { lt: PHONE_CODE_MAX_ATTEMPTS },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  for (const c of candidates) {
    const expected = Buffer.from(c.codeHash, "hex");
    const given = Buffer.from(hashCode(c.profileId, c.phone, code), "hex");
    if (timingSafeEqual(expected, given)) {
      await markVerified(c.id, c.profileId, c.phone);
      return c.profileId;
    }
  }
  // Mauvais code : un essai compté sur chaque code actif de ce numéro.
  if (candidates.length) {
    await db.phoneCode.updateMany({
      where: { id: { in: candidates.map((c) => c.id) } },
      data: { attempts: { increment: 1 } },
    });
  }
  return null;
}

export type CheckCodeResult = "verified" | "invalid" | "expired" | "too_many";

export async function checkPayoutPhoneCode(profileId: string, code: string): Promise<CheckCodeResult> {
  if (!/^\d{6}$/.test(code)) return "invalid";
  const profile = await db.profile.findUniqueOrThrow({ where: { id: profileId }, select: { payoutPhone: true } });
  const current = await db.phoneCode.findFirst({
    where: { profileId, consumedAt: null, channel: "sms" },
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

  await markVerified(current.id, profileId, current.phone);
  return "verified";
}
