import { subDays } from "date-fns";
import { toCsv } from "@/lib/admin-rules";
import { requireRole } from "@/server/auth";
import { getLedgerExport } from "@/server/admin/queries";

/** Export CSV du grand livre (admin uniquement). `?from=AAAA-MM-JJ&to=AAAA-MM-JJ`, 30 derniers jours par défaut. */
export async function GET(request: Request) {
  await requireRole("ADMIN");
  const url = new URL(request.url);
  const now = new Date();
  const parse = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);
  const to = parse(url.searchParams.get("to")) ?? now;
  const from = parse(url.searchParams.get("from")) ?? subDays(to, 30);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to) {
    return new Response("Période invalide", { status: 400 });
  }
  const lines = await getLedgerExport(from, to);
  const csv = toCsv([
    ["date", "transaction", "type", "cle", "commande", "paiement", "retrait", "compte", "titulaire", "montant_fcfa", "memo"],
    ...lines.map((l) => [
      l.createdAt.toISOString(),
      l.transaction.id,
      l.transaction.type,
      l.transaction.idempotencyKey,
      l.transaction.orderId ?? "",
      l.transaction.paymentId ?? "",
      l.transaction.payoutId ?? "",
      l.account.kind,
      l.account.profile?.fullName ?? "",
      l.amount,
      l.transaction.memo ?? "",
    ]),
  ]);
  const name = `grand-livre_${from.toISOString().slice(0, 10)}_${to.toISOString().slice(0, 10)}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
