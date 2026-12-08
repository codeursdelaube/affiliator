import "server-only";
import { isNetworkOf, SASPAY_NETWORKS } from "@/config/saspay";
import { MIN_PAYOUT_AGE, PAYOUT_PHONE_COOLDOWN_HOURS } from "@/config/settings";
import { Prisma } from "@/generated/prisma/client";
import { newConfirmToken } from "@/lib/codes";
import { env } from "@/lib/env";
import { feeChargeMode, payoutBlock, payoutNeedsReview, type PayoutBlock } from "@/lib/payout-rules";
import { COUNTRIES } from "@/lib/phone";
import { db } from "@/server/db";
import {
  getBalance,
  InsufficientFundsError,
  MONEY_TX,
  postPayoutFail,
  postPayoutRequest,
  postPayoutSuccess,
} from "@/server/ledger";
import { initializePayout, SaspayError, verifyPayout } from "@/server/saspay/client";
import { getSettings } from "@/server/settings";

/**
 * Retraits des affiliés vers mobile money.
 * 1. Demande : vérifications (payoutBlock), Payout PENDING + écriture PAYOUT_REQUEST dans la même transaction
 *    (un seul retrait en cours, garanti aussi par un index unique partiel en base).
 *    Numéro de retrait non vérifié ⇒ AWAITING_REVIEW : l'argent est réservé, un admin valide avant l'envoi.
 * 2. Envoi à SasPay avec `Idempotency-Key` = Payout.idempotencyKey : rejouable sans double versement.
 * 3. Issue confirmée par vérification API (webhook ou réconciliation) : PAYOUT_SUCCESS ou PAYOUT_FAIL.
 */

export class PayoutError extends Error {
  constructor(readonly code: PayoutBlock | "not_configured" | "bad_network" | "currency") {
    super(code);
    this.name = "PayoutError";
  }
}

function splitPhone(phone: string) {
  const country = COUNTRIES.find((c) => phone.startsWith(`+${c.dial}`));
  return country ? { country: country.code, national: phone.slice(country.dial.length + 1) } : null;
}

export async function requestPayout(
  profileId: string,
  amount: number,
  method: string,
): Promise<{ payoutId: string; review: boolean }> {
  if (!env().SASPAY_SECRET_KEY) throw new PayoutError("not_configured");
  const settings = await getSettings();

  const { payoutId, review } = await db.$transaction(async (tx) => {
    // Verrou sur le profil : deux demandes simultanées sont sérialisées.
    await tx.$queryRaw`SELECT id FROM "Profile" WHERE id = ${profileId}::uuid FOR UPDATE`;
    const profile = await tx.profile.findUniqueOrThrow({ where: { id: profileId } });
    const available = await getBalance(tx, "AFFILIATE_AVAILABLE", profileId);
    const open = await tx.payout.count({ where: { profileId, status: { in: ["AWAITING_REVIEW", "PENDING", "PROCESSING"] } } });
    const block = payoutBlock({
      amount,
      available,
      minPayout: settings.minPayout,
      hasOpenPayout: open > 0,
      payoutPhone: profile.payoutPhone,
      payoutPhoneChangedAt: profile.payoutPhoneChangedAt,
      birthDate: profile.birthDate,
      now: new Date(),
      cooldownHours: PAYOUT_PHONE_COOLDOWN_HOURS,
      minAge: MIN_PAYOUT_AGE,
    });
    if (block) throw new PayoutError(block);
    const parts = splitPhone(profile.payoutPhone!);
    if (!parts || !isNetworkOf(parts.country, method)) throw new PayoutError("bad_network");
    if (SASPAY_NETWORKS[parts.country]?.currency !== env().APP_CURRENCY) throw new PayoutError("currency");

    const review = payoutNeedsReview(profile.payoutPhoneVerifiedAt);
    const payout = await tx.payout.create({
      data: {
        profileId,
        status: review ? "AWAITING_REVIEW" : "PENDING",
        amount,
        phone: profile.payoutPhone!,
        method,
        country: parts.country,
        currency: env().APP_CURRENCY,
        idempotencyKey: `payout:${newConfirmToken()}`,
      },
    });
    try {
      await postPayoutRequest(tx, { payoutId: payout.id, profileId, amount });
    } catch (error) {
      if (error instanceof InsufficientFundsError) throw new PayoutError("above_balance");
      throw error;
    }
    await tx.profile.update({ where: { id: profileId }, data: { payoutNetwork: method } });
    return { payoutId: payout.id, review };
  }, MONEY_TX).catch((error: unknown) => {
    // Index unique partiel : un autre retrait vient d'être ouvert.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new PayoutError("open_payout");
    }
    throw error;
  });

  if (!review) await sendPayout(payoutId);
  return { payoutId, review };
}

/** Envoie (ou renvoie) un retrait PENDING à SasPay. Sûr à rejouer grâce à l'Idempotency-Key. */
export async function sendPayout(payoutId: string): Promise<void> {
  const payout = await db.payout.findUnique({ where: { id: payoutId }, include: { profile: true } });
  if (!payout || payout.status !== "PENDING") return;
  const settings = await getSettings();
  const parts = splitPhone(payout.phone);
  const [firstName, ...rest] = payout.profile.fullName.split(" ");
  try {
    const result = await initializePayout(
      {
        amount: payout.amount,
        currency: payout.currency,
        country: payout.country,
        method: payout.method,
        msisdn: parts?.national ?? payout.phone.replace(/^\+/, ""),
        phone: payout.phone,
        firstName,
        lastName: rest.join(" ") || undefined,
        email: payout.profile.email ?? undefined,
        description: "Retrait de gains Affiliator",
        metadata: { payoutId: payout.id },
        feeChargeMode: feeChargeMode("payout", settings.saspayFeesPaidBy),
      },
      payout.idempotencyKey,
    );
    if (!result?.id) throw new SaspayError(502, "bad_response", "Réponse sans id");
    await db.payout.updateMany({
      where: { id: payout.id, status: "PENDING" },
      data: { status: "PROCESSING", providerRef: result.id, sentAt: new Date() },
    });
  } catch (error) {
    if (error instanceof SaspayError && error.definitive) {
      // Refus définitif (opérateur invalide, payouts non activés, IP non autorisée…) : l'argent revient.
      await failPayout(payout.id, error.code);
    } else {
      // Réseau, délai, 5xx, 409 en cours… : on retentera (réconciliation) avec la même clé.
      console.error("sendPayout", payout.id, error);
    }
  }
}

/** Échec d'un retrait (refus SasPay ou décision admin) : statut FAILED + PAYOUT_FAIL (l'argent revient). */
export async function failPayout(
  payoutId: string,
  reason: string,
  review?: { adminId: string; audit: (tx: Prisma.TransactionClient) => Promise<void> },
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const payout = await tx.payout.findUniqueOrThrow({ where: { id: payoutId } });
    const moved = await tx.payout.updateMany({
      // Refus admin : uniquement un retrait en attente de validation.
      where: { id: payoutId, status: { in: review ? ["AWAITING_REVIEW"] : ["AWAITING_REVIEW", "PENDING", "PROCESSING"] } },
      data: {
        status: "FAILED",
        failureReason: reason.slice(0, 200),
        ...(review ? { reviewedById: review.adminId, reviewedAt: new Date() } : {}),
      },
    });
    if (moved.count !== 1) return false;
    await postPayoutFail(tx, { payoutId, profileId: payout.profileId, amount: payout.amount });
    if (review) await review.audit(tx);
    return true;
  }, MONEY_TX);
}

/**
 * Validation admin d'un retrait vers un numéro non vérifié : le numéro devient vérifié (s'il n'a pas
 * changé entre-temps) et le retrait part chez SasPay. Renvoie false si déjà traité.
 */
export async function approvePayout(
  adminId: string,
  payoutId: string,
  audit: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<boolean> {
  const approved = await db.$transaction(async (tx) => {
    const payout = await tx.payout.findUniqueOrThrow({ where: { id: payoutId } });
    const moved = await tx.payout.updateMany({
      where: { id: payoutId, status: "AWAITING_REVIEW" },
      data: { status: "PENDING", reviewedById: adminId, reviewedAt: new Date() },
    });
    if (moved.count !== 1) return false;
    await tx.profile.updateMany({
      where: { id: payout.profileId, payoutPhone: payout.phone, payoutPhoneVerifiedAt: null },
      data: { payoutPhoneVerifiedAt: new Date() },
    });
    await audit(tx);
    return true;
  });
  if (approved) await sendPayout(payoutId);
  return approved;
}

/** Vérifie un retrait envoyé auprès de SasPay et applique l'issue (succès / échec). Idempotent. */
export async function reconcilePayout(payoutId: string): Promise<"succeeded" | "failed" | "pending" | "skipped"> {
  const payout = await db.payout.findUnique({ where: { id: payoutId } });
  if (!payout) return "skipped";
  if (payout.status === "PENDING") {
    await sendPayout(payout.id);
    return "pending";
  }
  if (payout.status !== "PROCESSING" || !payout.providerRef) return "skipped";

  const transaction = await verifyPayout(payout.providerRef);
  if (transaction.status === "SUCCESS") {
    await db.$transaction(async (tx) => {
      const moved = await tx.payout.updateMany({
        where: { id: payout.id, status: "PROCESSING" },
        data: { status: "SUCCEEDED" },
      });
      if (moved.count !== 1) return;
      await postPayoutSuccess(tx, { payoutId: payout.id, profileId: payout.profileId, amount: payout.amount });
    }, MONEY_TX);
    return "succeeded";
  }
  if (transaction.status === "FAILED" || transaction.status === "CANCELLED") {
    await failPayout(payout.id, `saspay_${transaction.status.toLowerCase()}`);
    return "failed";
  }
  return "pending";
}
