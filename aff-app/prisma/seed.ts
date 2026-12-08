/**
 * Seed de démonstration : 1 admin, 2 boutiques, 9 produits, 3 affiliés.
 * Idempotent (upserts). Nécessite DIRECT_URL + clés Supabase (création des comptes Auth).
 * Lancement : npm run db:seed (condition « react-server » : le seed passe par src/server/ledger,
 * seul module autorisé à écrire dans le grand livre).
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "../src/generated/prisma/client";
import { DEMO_ADMIN, DEMO_AFFILIATES, DEMO_PRODUCTS, DEMO_SHOPS } from "../src/content/demo";
import { newLinkCode } from "../src/lib/codes";
import { isProductionDatabase, PRODUCTION_DB_MESSAGE } from "../src/lib/database-role";
import { accountId, postTransaction } from "../src/server/ledger";

/** Recharge de démo de chaque boutique (FCFA), pour que ses produits apparaissent au catalogue. */
const DEMO_TOPUP = 50_000;

config({ path: [".env.local", ".env"], quiet: true });

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable ${name} manquante : complétez .env.local (voir .env.example).`);
  return value;
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: required("DIRECT_URL") }) });
const supabase = createClient(required("SUPABASE_URL"), required("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Crée (ou retrouve) l'utilisateur Supabase Auth du numéro, puis son Profile. */
async function ensureProfile(input: {
  phone: string;
  fullName: string;
  roles: Role[];
  city?: string;
  promoCode?: string;
}) {
  const created = await supabase.auth.admin.createUser({ phone: input.phone, phone_confirm: true });
  let userId = created.data.user?.id;
  if (!userId) {
    // Déjà inscrit : on le retrouve dans la liste.
    const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (error) throw error;
    const digits = input.phone.replace(/^\+/, "");
    userId = data.users.find((u) => u.phone === digits || u.phone === input.phone)?.id;
    if (!userId) throw created.error ?? new Error(`Utilisateur introuvable : ${input.phone}`);
  }

  const data = {
    phone: input.phone,
    phoneVerifiedAt: new Date(), // comptes créés par numéro (phone_confirm)
    fullName: input.fullName,
    roles: input.roles,
    city: input.city ?? null,
    promoCode: input.promoCode ?? null,
    payoutPhone: input.roles.includes("AFFILIATE") ? input.phone : null,
    charterAcceptedAt: new Date(),
  };
  return db.profile.upsert({ where: { id: userId }, create: { id: userId, ...data }, update: data });
}

async function ensureLedgerAccounts(profileId: string, roles: Role[]) {
  const kinds = [
    ...(roles.includes("SHOP") ? (["SHOP_AVAILABLE", "SHOP_LOCKED"] as const) : []),
    ...(roles.includes("AFFILIATE") ? (["AFFILIATE_AVAILABLE", "AFFILIATE_PAYOUT_PENDING"] as const) : []),
  ];
  for (const kind of kinds) {
    await db.ledgerAccount.upsert({
      where: { kind_profileId: { kind, profileId } },
      create: { kind, profileId },
      update: {},
    });
  }
}

/**
 * Recharge de démo idempotente : un Payment SUCCEEDED + l'écriture TOPUP correspondante
 * (SASPAY_EXTERNAL −m, SHOP_AVAILABLE +m), comme le ferait le webhook SasPay.
 */
async function demoTopup(ownerId: string) {
  const key = `demo-topup:${ownerId}`;
  const payment = await db.payment.upsert({
    where: { idempotencyKey: key },
    create: { profileId: ownerId, amount: DEMO_TOPUP, status: "SUCCEEDED", idempotencyKey: key },
    update: {},
  });
  await db.$transaction(async (tx) => {
    const external = await accountId(tx, "SASPAY_EXTERNAL", null);
    const available = await accountId(tx, "SHOP_AVAILABLE", ownerId);
    await postTransaction(tx, {
      type: "TOPUP",
      idempotencyKey: `topup:${payment.id}`,
      paymentId: payment.id,
      memo: "Recharge de démonstration",
      lines: [
        { accountId: external, amount: -payment.amount },
        { accountId: available, amount: payment.amount },
      ],
    });
  });
}

async function main() {
  if (await isProductionDatabase(required("DIRECT_URL"))) throw new Error(PRODUCTION_DB_MESSAGE);
  console.log("→ Administrateur");
  await ensureProfile({ ...DEMO_ADMIN, roles: ["ADMIN"] });

  console.log("→ Boutiques, programmes et produits");
  for (const s of DEMO_SHOPS) {
    const owner = await ensureProfile({
      phone: s.ownerPhone,
      fullName: s.ownerName,
      roles: ["SHOP"],
      city: s.city,
    });
    await ensureLedgerAccounts(owner.id, ["SHOP"]);
    await demoTopup(owner.id);

    const shopData = {
      name: s.name,
      description: s.description,
      city: s.city,
      whatsapp: s.whatsapp,
      verified: s.verified,
    };
    const shop = await db.shop.upsert({
      where: { slug: s.slug },
      create: { slug: s.slug, ownerId: owner.id, ...shopData },
      update: shopData,
    });

    await db.affiliateProgram.upsert({
      where: { shopId: shop.id },
      create: { shopId: shop.id, ...s.program },
      update: s.program,
    });

    for (const p of DEMO_PRODUCTS.filter((x) => x.shopSlug === s.slug)) {
      const productData = {
        title: p.title,
        description: p.description,
        price: p.price,
        category: p.category,
      };
      await db.product.upsert({
        where: { id: p.id },
        create: {
          id: p.id,
          shopId: shop.id,
          ...productData,
          images: { create: [{ url: p.image, position: 0 }] },
        },
        update: productData,
      });
    }
  }

  console.log("→ Affiliés, adhésions et liens");
  const programs = await db.affiliateProgram.findMany({ include: { shop: { include: { products: true } } } });
  for (const [index, a] of DEMO_AFFILIATES.entries()) {
    const affiliate = await ensureProfile({ ...a, roles: ["AFFILIATE"] });
    await ensureLedgerAccounts(affiliate.id, ["AFFILIATE"]);

    for (const program of programs) {
      // Le dernier affilié attend encore l'approbation des programmes qui la demandent.
      const status =
        program.requiresApproval && index === DEMO_AFFILIATES.length - 1 ? "PENDING" : "ACCEPTED";
      await db.programMembership.upsert({
        where: { programId_affiliateId: { programId: program.id, affiliateId: affiliate.id } },
        create: { programId: program.id, affiliateId: affiliate.id, status },
        update: { status },
      });
      if (status !== "ACCEPTED") continue;
      for (const product of program.shop.products) {
        await db.affiliateLink.upsert({
          where: { affiliateId_productId: { affiliateId: affiliate.id, productId: product.id } },
          create: { affiliateId: affiliate.id, productId: product.id, code: newLinkCode() },
          update: {},
        });
      }
    }
  }

  console.log("✔ Seed terminé");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
