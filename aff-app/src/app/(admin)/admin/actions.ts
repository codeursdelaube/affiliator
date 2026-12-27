"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { settingsSchema } from "@/lib/admin-rules";
import { isSafeInternalHref, type BroadcastAudience } from "@/lib/notifications";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { audit } from "@/server/admin/audit";
import { AdminError, resolveDispute } from "@/server/admin/disputes";
import { AdjustmentError, adjustShopBalance } from "@/server/admin/ledger-adjustment";
import { approvePayoutReview, rejectPayoutReview } from "@/server/admin/payouts";
import { broadcastNotifications } from "@/server/notifications/service";
import {
  blockProduct,
  closeContactMessage,
  dismissReport,
  setProfileStatus,
  setShopStatus,
  setShopVerified,
  unblockProduct,
  updateSettings,
} from "@/server/admin/moderation";
import { LIMITS, rateLimit } from "@/server/rate-limit";

export type AdminState = { status: "idle" | "ok" | "error"; message?: string };

const c = t.admin.common;
const id = z.string().min(1).max(40);
const uuid = z.uuid();
const reason = z.string().trim().min(3).max(300);

/** Admin connecté (rôle revérifié côté serveur) et non limité en débit. */
async function guard(): Promise<{ adminId: string } | AdminState> {
  const admin = await requireRole("ADMIN");
  const [limit, windowSeconds] = LIMITS.adminActions;
  if (!(await rateLimit(`admin:${admin.id}`, limit, windowSeconds))) return { status: "error", message: c.rate };
  return { adminId: admin.id };
}

function fail(error: unknown, where: string): AdminState {
  if (error instanceof AdminError) {
    if (error.code === "conflict") {
      refresh();
      return { status: "error", message: c.conflict };
    }
    if (error.code === "forbidden") return { status: "error", message: c.forbidden };
  }
  console.error(where, error);
  return { status: "error", message: c.error };
}

function done(shopSlug?: string | null, message: string = c.done): AdminState {
  if (shopSlug) updateTag(`shop:${shopSlug}`);
  refresh();
  return { status: "ok", message };
}

export async function verifyShopAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z.object({ shopId: id, verified: z.enum(["true", "false"]) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    return done(await setShopVerified(g.adminId, parsed.data.shopId, parsed.data.verified === "true"));
  } catch (error) {
    return fail(error, "verifyShopAction");
  }
}

export async function shopStatusAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z
    .object({ shopId: id, status: z.enum(["ACTIVE", "SUSPENDED"]), reason: reason.optional().or(z.literal("")) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success || (parsed.data.status !== "ACTIVE" && !parsed.data.reason)) {
    return { status: "error", message: c.invalid };
  }
  try {
    return done(await setShopStatus(g.adminId, parsed.data.shopId, parsed.data.status, parsed.data.reason || null));
  } catch (error) {
    return fail(error, "shopStatusAction");
  }
}

export async function profileStatusAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z
    .object({
      profileId: uuid,
      status: z.enum(["ACTIVE", "SUSPENDED", "BANNED"]),
      reason: reason.optional().or(z.literal("")),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success || (parsed.data.status !== "ACTIVE" && !parsed.data.reason)) {
    return { status: "error", message: c.invalid };
  }
  try {
    const slug = await setProfileStatus(g.adminId, parsed.data.profileId, parsed.data.status, parsed.data.reason || null);
    return done(slug);
  } catch (error) {
    return fail(error, "profileStatusAction");
  }
}

export async function blockProductAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z.object({ productId: id, reason }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    return done(await blockProduct(g.adminId, parsed.data.productId, parsed.data.reason));
  } catch (error) {
    return fail(error, "blockProductAction");
  }
}

export async function unblockProductAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z.object({ productId: id }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    return done(await unblockProduct(g.adminId, parsed.data.productId));
  } catch (error) {
    return fail(error, "unblockProductAction");
  }
}

export async function dismissReportAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z.object({ reportId: id }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    await dismissReport(g.adminId, parsed.data.reportId);
    return done();
  } catch (error) {
    return fail(error, "dismissReportAction");
  }
}

export async function resolveDisputeAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z
    .object({ disputeId: id, outcome: z.enum(["affiliate", "shop"]), reason })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    const slug = await resolveDispute(g.adminId, parsed.data.disputeId, parsed.data.outcome, parsed.data.reason);
    return done(slug);
  } catch (error) {
    return fail(error, "resolveDisputeAction");
  }
}

export async function settingsAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = settingsSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    const n = await updateSettings(g.adminId, parsed.data);
    return done(null, t.admin.settings.saved(n));
  } catch (error) {
    return fail(error, "settingsAction");
  }
}

export async function closeContactAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z.object({ messageId: id }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    await closeContactMessage(g.adminId, parsed.data.messageId);
    return done();
  } catch (error) {
    return fail(error, "closeContactAction");
  }
}

export async function adjustLedgerAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z
    .object({
      shopId: id,
      direction: z.enum(["credit", "debit"]),
      amount: z.coerce.number().int().min(1).max(10_000_000),
      reason,
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    const slug = await adjustShopBalance({ adminId: g.adminId, ...parsed.data });
    return done(slug, "Ajustement enregistré au grand livre.");
  } catch (error) {
    if (error instanceof AdjustmentError && error.code === "insufficient_funds") {
      return { status: "error", message: "Solde disponible insuffisant sur cette boutique." };
    }
    return fail(error, "adjustLedgerAction");
  }
}

const AUDIENCES = [
  "shops_no_products",
  "shops_no_program",
  "shops_zero_balance",
  "shops_all",
  "affiliates_all",
  "all",
] as const;

export async function broadcastNotificationAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z
    .object({
      audience: z.enum(AUDIENCES),
      title: z.string().trim().min(3).max(90),
      body: z.string().trim().min(5).max(300),
      href: z.string().trim().refine(isSafeInternalHref, "Lien interne invalide."),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { status: "error", message: c.invalid };
  try {
    const res = await broadcastNotifications({
      audience: parsed.data.audience as BroadcastAudience,
      title: parsed.data.title,
      body: parsed.data.body,
      href: parsed.data.href,
    });
    await audit(g.adminId, "notification.broadcast", `audience:${parsed.data.audience}`, {
      title: parsed.data.title,
      recipients: res.recipients,
      pushed: res.pushed,
    });
    return done(
      null,
      `Envoyé à ${res.recipients} compte${res.recipients > 1 ? "s" : ""} (${res.pushed} push livré${res.pushed > 1 ? "s" : ""}).`,
    );
  } catch (error) {
    return fail(error, "broadcastNotificationAction");
  }
}

export async function reviewPayoutAction(_prev: AdminState, fd: FormData): Promise<AdminState> {
  const g = await guard();
  if ("status" in g) return g;
  const parsed = z
    .object({ payoutId: id, decision: z.enum(["approve", "reject"]), reason: reason.optional().or(z.literal("")) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success || (parsed.data.decision === "reject" && !parsed.data.reason)) {
    return { status: "error", message: c.invalid };
  }
  try {
    if (parsed.data.decision === "approve") await approvePayoutReview(g.adminId, parsed.data.payoutId);
    else await rejectPayoutReview(g.adminId, parsed.data.payoutId, parsed.data.reason!);
    return done();
  } catch (error) {
    return fail(error, "reviewPayoutAction");
  }
}
