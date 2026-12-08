"use server";

import { refresh } from "next/cache";
import { addHours } from "date-fns";
import { z } from "zod";
import { PAYOUT_PHONE_COOLDOWN_HOURS } from "@/config/settings";
import { formatDateTime, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { PayoutError, requestPayout } from "@/server/money/payouts";
import { checkPayoutPhoneCode, sendPayoutPhoneCode } from "@/server/phone-verification";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { getSettings } from "@/server/settings";
import { SmsUnavailableError } from "@/server/sms";

export type WalletState = { status: "idle" | "ok" | "error"; message?: string; step?: "code" };

const a = t.wallet.affiliate;

export async function sendCodeAction(): Promise<WalletState> {
  const profile = await requireRole("AFFILIATE");
  try {
    const result = await sendPayoutPhoneCode(profile.id);
    if (result === "sent") return { status: "ok", message: a.codeSent, step: "code" };
    if (result === "already_verified") {
      refresh();
      return { status: "ok", message: a.verified };
    }
    return { status: "error", message: a.codeErrors[result] };
  } catch (error) {
    if (!(error instanceof SmsUnavailableError)) console.error("sendCodeAction", error);
    else console.error("sendCodeAction: SMS", error.message);
    return { status: "error", message: a.codeErrors.sms };
  }
}

export async function verifyCodeAction(_prev: WalletState, fd: FormData): Promise<WalletState> {
  const profile = await requireRole("AFFILIATE");
  const code = String(fd.get("code") ?? "").replace(/\D/g, "");
  const result = await checkPayoutPhoneCode(profile.id, code);
  if (result === "verified") {
    refresh();
    return { status: "ok", message: a.verified };
  }
  return { status: "error", message: a.codeErrors[result], step: "code" };
}

const payoutSchema = z.object({
  amount: z
    .string()
    .transform((v) => v.replace(/[\s  .]/g, ""))
    .pipe(z.string().regex(/^\d{1,9}$/).transform(Number)),
  method: z.string().regex(/^[a-z_]{2,30}$/),
});

/** Demande de retrait vers mobile money (toutes les règles sont revérifiées côté serveur). */
export async function payoutAction(_prev: WalletState, fd: FormData): Promise<WalletState> {
  const profile = await requireRole("AFFILIATE");
  const parsed = payoutSchema.safeParse({ amount: String(fd.get("amount") ?? ""), method: String(fd.get("method") ?? "") });
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { status: "error", message: field === "method" ? a.blocks.bad_network : a.blocks.amount_invalid };
  }
  const [limit, windowSeconds] = LIMITS.payoutsPerProfile;
  if (!(await rateLimit(`payout:${profile.id}`, limit, windowSeconds))) {
    return { status: "error", message: a.blocks.rate };
  }
  try {
    await requestPayout(profile.id, parsed.data.amount, parsed.data.method);
  } catch (error) {
    if (error instanceof PayoutError) {
      const { minPayout } = await getSettings();
      const b = a.blocks;
      const message =
        error.code === "below_min"
          ? b.below_min(formatFcfa(minPayout))
          : error.code === "phone_cooldown"
            ? b.phone_cooldown(
                formatDateTime(addHours(profile.payoutPhoneChangedAt ?? new Date(), PAYOUT_PHONE_COOLDOWN_HOURS)),
              )
            : b[error.code];
      return { status: "error", message };
    }
    console.error("payoutAction", error);
    return { status: "error", message: a.blocks.error };
  }
  refresh();
  return { status: "ok", message: a.requested };
}
