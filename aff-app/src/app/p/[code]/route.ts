import { after, NextResponse, type NextRequest } from "next/server";
import { ATTRIBUTION_COOKIE, ATTRIBUTION_COOKIE_DAYS, CLICK_DEDUP_HOURS } from "@/config/settings";
import { env } from "@/lib/env";
import { isBot } from "@/lib/orders";
import { db } from "@/server/db";
import { hashFingerprint, truncateIp } from "@/server/fingerprint";
import { LIMITS, rateLimit } from "@/server/rate-limit";

const CODE = /^[23456789a-km-zA-HJ-NP-Z]{8}$/;

/**
 * Lien court d'affilié /p/[code] (section 6.1) :
 * 1. clic enregistré une fois par empreinte, par lien, par 24 h (robots et aperçus : non comptés) ;
 * 2. cookie `aff` (httpOnly, 30 jours) avec l'id du lien ;
 * 3. redirection vers la page produit publique.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/p/[code]">) {
  const { code } = await ctx.params;
  const home = new URL("/", request.url);
  if (!CODE.test(code)) return NextResponse.redirect(home, 302);

  const link = await db.affiliateLink.findUnique({
    where: { code },
    select: {
      id: true,
      affiliate: { select: { promoCode: true } },
      product: {
        select: {
          id: true,
          visible: true,
          blockedAt: true,
          shop: { select: { slug: true, status: true, owner: { select: { status: true } } } },
        },
      },
    },
  });
  if (
    !link ||
    !link.product.visible ||
    link.product.blockedAt ||
    link.product.shop.status !== "ACTIVE" ||
    link.product.shop.owner.status !== "ACTIVE"
  ) {
    return NextResponse.redirect(home, 302);
  }

  const target = new URL(`/b/${link.product.shop.slug}/${link.product.id}`, request.url);
  if (link.affiliate.promoCode) target.searchParams.set("aff", link.affiliate.promoCode);
  const response = NextResponse.redirect(target, 302);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex");

  const ua = request.headers.get("user-agent");
  const bot = isBot(ua);
  if (!bot) {
    response.cookies.set(ATTRIBUTION_COOKIE, link.id, {
      httpOnly: true,
      secure: env().NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ATTRIBUTION_COOKIE_DAYS * 24 * 3600,
    });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "unknown";
  const fingerprint = hashFingerprint([truncateIp(ip), ua ?? ""], env().FINGERPRINT_SALT);

  // Enregistrement après la réponse : la redirection n'attend pas la base.
  after(async () => {
    const [limit, windowSeconds] = LIMITS.clicksPerClient;
    if (!(await rateLimit(`click:${fingerprint}`, limit, windowSeconds))) return;
    const since = new Date(Date.now() - CLICK_DEDUP_HOURS * 3600 * 1000);
    const seen = await db.click.findFirst({
      where: { linkId: link.id, fingerprint, createdAt: { gte: since } },
      select: { id: true },
    });
    if (!seen) await db.click.create({ data: { linkId: link.id, fingerprint, isBot: bot } });
  });

  return response;
}
