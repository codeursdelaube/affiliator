"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_TOPUP } from "@/config/saspay";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { startTopup, TopupError } from "@/server/money/topups";
import { LIMITS, rateLimit } from "@/server/rate-limit";
import { getSettings } from "@/server/settings";
import { requireShop } from "@/server/shop/queries";

export type TopupState = { status: "idle" | "error"; message?: string };

const e = t.wallet.shop.errors;
const amountSchema = z
  .string()
  .transform((v) => v.replace(/[\s  .]/g, ""))
  .pipe(z.string().regex(/^\d{1,9}$/).transform(Number));

/** Recharge : crée le paiement puis envoie la boutique sur la page sécurisée SasPay. */
export async function topupAction(_prev: TopupState, fd: FormData): Promise<TopupState> {
  const { profile } = await requireShop();
  const parsed = amountSchema.safeParse(String(fd.get("amount") ?? ""));
  if (!parsed.success) return { status: "error", message: e.amount };
  const amount = parsed.data;
  const { minTopup } = await getSettings();
  if (amount < minTopup) return { status: "error", message: e.below_min(formatFcfa(minTopup)) };
  if (amount > MAX_TOPUP) return { status: "error", message: e.above_max };
  const [limit, windowSeconds] = LIMITS.topupsPerProfile;
  if (!(await rateLimit(`topup:${profile.id}`, limit, windowSeconds))) return { status: "error", message: e.rate };

  let url: string;
  try {
    url = await startTopup({
      profileId: profile.id,
      amount,
      email: profile.email,
      name: profile.fullName,
      phone: profile.phone,
    });
  } catch (error) {
    if (error instanceof TopupError && error.code !== "below_min" && error.code !== "above_max") {
      return { status: "error", message: e[error.code] };
    }
    return { status: "error", message: e.provider };
  }
  redirect(url);
}
