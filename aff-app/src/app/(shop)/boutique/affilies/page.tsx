import type { Metadata } from "next";
import { Users } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterPills } from "@/components/ui/FilterPills";
import type { MembershipStatus } from "@/generated/prisma/client";
import { formatDate, formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import type { MembershipDecision } from "@/lib/membership";
import { db } from "@/server/db";
import { requireShop } from "@/server/shop/queries";
import { decideMembershipAction } from "./actions";

export const metadata: Metadata = { title: "Affiliés" };

const a = t.shop.affiliates;
const TABS = {
  demandes: ["PENDING"],
  actifs: ["ACCEPTED"],
  exclus: ["EXCLUDED", "REJECTED"],
} satisfies Record<string, MembershipStatus[]>;
type Tab = keyof typeof TABS;

export default async function AffiliatesPage({ searchParams }: PageProps<"/boutique/affilies">) {
  const { shop } = await requireShop();
  const program = shop.program;
  if (!program) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{a.title}</h1>
        <EmptyState
          icon={Users}
          title={a.title}
          text={a.noProgram}
          action={<ButtonLink href="/boutique/programme">{t.shop.createProgram}</ButtonLink>}
        />
      </div>
    );
  }

  const sp = await searchParams;
  const requested = typeof sp.onglet === "string" ? sp.onglet : "";
  const counts = await db.programMembership.groupBy({
    by: ["status"],
    where: { programId: program.id },
    _count: { _all: true },
  });
  const countOf = (tab: Tab) =>
    counts.filter((c) => (TABS[tab] as MembershipStatus[]).includes(c.status)).reduce((s, c) => s + c._count._all, 0);
  const tab: Tab =
    requested in TABS ? (requested as Tab) : countOf("demandes") > 0 ? "demandes" : "actifs";

  const memberships = await db.programMembership.findMany({
    where: { programId: program.id, status: { in: TABS[tab] } },
    orderBy: { createdAt: tab === "demandes" ? "asc" : "desc" },
    take: 200,
    include: { affiliate: { select: { id: true, fullName: true, city: true, promoCode: true } } },
  });

  // Ventes validées et gains de chaque affilié sur CETTE boutique.
  const stats = memberships.length
    ? await db.commission.groupBy({
        by: ["affiliateId"],
        where: {
          affiliateId: { in: memberships.map((m) => m.affiliateId) },
          order: { shopId: shop.id },
          status: "AVAILABLE",
        },
        _count: { _all: true },
        _sum: { affiliateAmount: true },
      })
    : [];

  return (
    <div className="flex flex-col gap-5">
      <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{a.title}</h1>
      <FilterPills
        label={a.title}
        items={(Object.keys(TABS) as Tab[]).map((key) => ({
          href: `/boutique/affilies?onglet=${key}`,
          label: a.tabs[key],
          count: countOf(key),
          active: key === tab,
        }))}
      />

      {memberships.length === 0 ? (
        <p className="m-0 rounded-[18px] border border-line bg-surface p-6 text-center text-text-2">{a.empty[tab]}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {memberships.map((m) => {
            const s = stats.find((x) => x.affiliateId === m.affiliateId);
            return (
              <li
                key={m.id}
                className="flex flex-wrap items-center gap-3 rounded-[16px] border border-line bg-surface p-3.5"
              >
                <Avatar name={m.affiliate.fullName} size={40} />
                <div className="flex min-w-0 flex-[1_1_180px] flex-col">
                  <strong className="truncate text-[15px]">{m.affiliate.fullName}</strong>
                  <span className="text-[13px] text-muted">
                    {[m.affiliate.city, m.affiliate.promoCode].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <div className="flex flex-col text-[13px]">
                  {tab === "demandes" ? (
                    <span className="text-muted">{formatDate(m.createdAt)}</span>
                  ) : (
                    <span className="font-semibold text-gold-ink">
                      {a.salesEarned(s?._count._all ?? 0, formatFcfa(s?._sum.affiliateAmount ?? 0))}
                    </span>
                  )}
                  {m.status === "REJECTED" ? <span className="text-muted">{a.rejected}</span> : null}
                </div>
                <div className="ml-auto flex gap-2">
                  {m.status === "PENDING" ? (
                    <>
                      <Decision id={m.id} decision="reject" label={a.reject} variant="ghost" />
                      <Decision id={m.id} decision="accept" label={a.accept} variant="primary" />
                    </>
                  ) : null}
                  {m.status === "ACCEPTED" ? (
                    <Decision id={m.id} decision="exclude" label={a.exclude} variant="danger-outline" confirm={a.excludeConfirm} />
                  ) : null}
                  {m.status === "EXCLUDED" ? (
                    <Decision id={m.id} decision="reinstate" label={a.reinstate} variant="outline" />
                  ) : null}
                  {m.status === "REJECTED" ? (
                    <Decision id={m.id} decision="accept" label={a.accept} variant="outline" />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Decision({
  id,
  decision,
  label,
  variant,
  confirm,
}: {
  id: string;
  decision: MembershipDecision;
  label: string;
  variant: "primary" | "ghost" | "outline" | "danger-outline";
  confirm?: string;
}) {
  return (
    <form action={decideMembershipAction}>
      <input type="hidden" name="membershipId" value={id} />
      <input type="hidden" name="decision" value={decision} />
      {confirm ? (
        <ConfirmSubmit message={confirm} variant={variant} size="sm">
          {label}
        </ConfirmSubmit>
      ) : (
        <button type="submit" className={buttonClass(variant, "sm")}>
          {label}
        </button>
      )}
    </form>
  );
}
