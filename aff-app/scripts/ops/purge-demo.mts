/**
 * Efface les données de démo de la base de PRODUCTION (après prepare-live.mts, rejouable sans effet).
 *
 * Supprimé : boutiques de démo, produits, programmes, adhésions, liens, clics, commandes, commissions,
 * litiges, signalements, recharges, retraits et codes des comptes de démo ; comptes de connexion
 * Supabase de démo.
 * Conservé (grand livre immuable) : les profils de démo, suspendus, sans numéro ni code promo, avec
 * leurs comptes et lignes du grand livre (soldes déjà remis à zéro par prepare-live).
 * Refuse de tourner si une commande de démo a crédité un vrai affilié (son historique en dépend).
 *
 * npx tsx --conditions=react-server scripts/ops/purge-demo.mts           (aperçu, n'écrit rien)
 * npx tsx --conditions=react-server scripts/ops/purge-demo.mts --confirm (exécute)
 */
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

const { db } = await import("../../src/server/db");
const { DEMO_ADMIN, DEMO_AFFILIATES, DEMO_SHOPS } = await import("../../src/content/demo");
const { createClient } = await import("@supabase/supabase-js");

const confirm = process.argv.includes("--confirm");
const DEMO_LABEL = "[démo] ";

const demoPhones = [DEMO_ADMIN.phone, ...DEMO_SHOPS.map((s) => s.ownerPhone), ...DEMO_AFFILIATES.map((a) => a.phone)];
// Profils déjà purgés : reconnus par le préfixe du nom (leur numéro a été effacé).
const demoProfiles = await db.profile.findMany({
  where: { OR: [{ phone: { in: demoPhones } }, { fullName: { startsWith: DEMO_LABEL } }] },
  select: { id: true, fullName: true, roles: true, status: true, email: true },
});
const demoIds = demoProfiles.map((p) => p.id);
if (demoProfiles.some((p) => p.email)) {
  console.error("Un profil de démo a un email (compte réel ?) : arrêt.", demoProfiles.filter((p) => p.email).map((p) => p.id));
  process.exit(1);
}

const shops = await db.shop.findMany({ where: { ownerId: { in: demoIds } }, select: { id: true } });
const shopIds = shops.map((s) => s.id);
const products = await db.product.findMany({ where: { shopId: { in: shopIds } }, select: { id: true } });
const productIds = products.map((p) => p.id);
const programs = await db.affiliateProgram.findMany({ where: { shopId: { in: shopIds } }, select: { id: true } });
const programIds = programs.map((p) => p.id);
const links = await db.affiliateLink.findMany({
  where: { OR: [{ productId: { in: productIds } }, { affiliateId: { in: demoIds } }] },
  select: { id: true },
});
const linkIds = links.map((l) => l.id);
const orders = await db.order.findMany({
  where: { OR: [{ shopId: { in: shopIds } }, { linkId: { in: linkIds } }] },
  select: { id: true, status: true, commission: { select: { affiliateId: true, status: true } } },
});
const orderIds = orders.map((o) => o.id);

const realCredited = orders.filter(
  (o) => o.commission && !demoIds.includes(o.commission.affiliateId) && o.commission.status === "AVAILABLE",
);
if (realCredited.length > 0) {
  console.error(`${realCredited.length} commande(s) de démo ont crédité un vrai affilié : arrêt, à traiter à la main.`);
  process.exit(1);
}

const plan = {
  profilsDémo: demoProfiles.map((p) => `${p.fullName} (${p.roles.join(",")}, ${p.status})`),
  boutiques: shopIds.length,
  produits: productIds.length,
  programmes: programIds.length,
  liens: linkIds.length,
  commandes: orderIds.length,
  clics: await db.click.count({ where: { linkId: { in: linkIds } } }),
  adhésions: await db.programMembership.count({ where: { OR: [{ programId: { in: programIds } }, { affiliateId: { in: demoIds } }] } }),
  signalements: await db.report.count({ where: { productId: { in: productIds } } }),
  litiges: await db.dispute.count({ where: { orderId: { in: orderIds } } }),
  recharges: await db.payment.count({ where: { profileId: { in: demoIds } } }),
  retraits: await db.payout.count({ where: { profileId: { in: demoIds } } }),
};
console.log(plan);

if (!confirm) {
  console.log("Aperçu seulement : relance avec --confirm pour supprimer.");
  await db.$disconnect();
  process.exit(0);
}

await db.$transaction(
  async (tx) => {
    await tx.report.deleteMany({ where: { productId: { in: productIds } } });
    await tx.dispute.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.commission.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.order.deleteMany({ where: { id: { in: orderIds } } });
    await tx.click.deleteMany({ where: { linkId: { in: linkIds } } });
    await tx.affiliateLink.deleteMany({ where: { id: { in: linkIds } } });
    await tx.programMembership.deleteMany({ where: { OR: [{ programId: { in: programIds } }, { affiliateId: { in: demoIds } }] } });
    await tx.affiliateProgram.deleteMany({ where: { id: { in: programIds } } });
    await tx.product.deleteMany({ where: { id: { in: productIds } } }); // images : cascade
    await tx.shop.deleteMany({ where: { id: { in: shopIds } } });
    await tx.payment.deleteMany({ where: { profileId: { in: demoIds } } });
    await tx.payout.deleteMany({ where: { profileId: { in: demoIds } } });
    await tx.phoneCode.deleteMany({ where: { profileId: { in: demoIds } } });
    for (const p of demoProfiles) {
      await tx.profile.update({
        where: { id: p.id },
        data: {
          status: "SUSPENDED",
          phone: null,
          payoutPhone: null,
          promoCode: null,
          fullName: p.fullName.startsWith(DEMO_LABEL) ? p.fullName : DEMO_LABEL + p.fullName,
        },
      });
    }
  },
  { timeout: 60_000 },
);
console.log("Données de démo supprimées.");

// Comptes de connexion Supabase (créés par le seed avec le numéro) : supprimés pour de bon.
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (url && key) {
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  for (const id of demoIds) {
    const { error } = await supabase.auth.admin.deleteUser(id);
    if (error && error.status !== 404) console.error("Compte de connexion non supprimé", id, error.message);
  }
  console.log("Comptes de connexion de démo supprimés.");
}
await db.$disconnect();
