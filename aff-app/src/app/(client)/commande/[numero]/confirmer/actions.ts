"use server";

import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { clientFingerprint } from "@/server/fingerprint";
import { confirmReceipt, OrderError, reportProblem } from "@/server/orders/service";
import { LIMITS, rateLimit } from "@/server/rate-limit";

export type ReceiptState = { status: "idle" | "ok" | "error"; message?: string; kind?: "received" | "reported" };

const r = t.order.receipt;

const base = z.object({
  number: z.string().regex(/^CMD-[A-Z0-9]{6}$/),
  token: z.string().min(16).max(64),
});

async function allowed(): Promise<boolean> {
  const [limit, windowSeconds] = LIMITS.receiptPerClient;
  return rateLimit(`receipt:${await clientFingerprint()}`, limit, windowSeconds);
}

/** « Oui, j'ai bien reçu » (lien de confirmation, sans compte). */
export async function confirmReceiptAction(_prev: ReceiptState, fd: FormData): Promise<ReceiptState> {
  const parsed = base.safeParse({ number: fd.get("number"), token: fd.get("token") });
  if (!parsed.success || !(await allowed())) return { status: "error", message: r.error };
  try {
    await confirmReceipt(parsed.data.number, parsed.data.token);
  } catch (error) {
    if (!(error instanceof OrderError)) console.error("confirmReceipt", error);
    return { status: "error", message: r.error };
  }
  return { status: "ok", kind: "received", message: r.thanks };
}

/** « J'ai un problème » : ouvre un litige, la commission est gelée. */
export async function reportProblemAction(_prev: ReceiptState, fd: FormData): Promise<ReceiptState> {
  const parsed = base
    .extend({ reason: z.string().trim().min(10, r.problemShort).max(500) })
    .safeParse({ number: fd.get("number"), token: fd.get("token"), reason: fd.get("reason") ?? "" });
  if (!parsed.success) {
    const short = parsed.error.issues.find((i) => i.path[0] === "reason");
    return { status: "error", message: short?.message ?? r.error };
  }
  if (!(await allowed())) return { status: "error", message: r.error };
  try {
    await reportProblem(parsed.data.number, parsed.data.token, parsed.data.reason);
  } catch (error) {
    if (!(error instanceof OrderError)) console.error("reportProblem", error);
    return { status: "error", message: r.error };
  }
  return { status: "ok", kind: "reported", message: r.reported };
}
