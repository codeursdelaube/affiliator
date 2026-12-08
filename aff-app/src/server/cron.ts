import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import type { JobReport } from "@/server/orders/jobs";

/**
 * Les crons Vercel envoient `Authorization: Bearer <CRON_SECRET>`. Comparaison à temps constant
 * (sur des empreintes de même longueur) : tout autre appel reçoit 401.
 */
export function isCronAuthorized(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(header), digest(`Bearer ${env().CRON_SECRET}`));
}

/** Exécute une tâche protégée et invalide la vitrine en cache des boutiques concernées. */
export async function runCron(request: Request, job: () => Promise<JobReport>) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const report = await job();
  for (const slug of report.shopSlugs) revalidateTag(`shop:${slug}`, "max");
  const { processed, failed } = report;
  return NextResponse.json({ processed, failed }, { status: failed > 0 && processed === 0 ? 500 : 200 });
}
