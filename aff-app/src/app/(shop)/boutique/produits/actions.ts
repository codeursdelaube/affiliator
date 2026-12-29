"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_PRODUCT_IMAGES, PRODUCT_CATEGORIES } from "@/config/settings";
import { CONTACT_BLOCK_MESSAGES, findContactInfo } from "@/lib/content-guard";
import { t } from "@/lib/i18n/fr";
import { canWithdrawByAge } from "@/lib/profile-rules";
import { db } from "@/server/db";
import { requireShop } from "@/server/shop/queries";
import { ImageError, removeImages, uploadImage } from "@/server/storage";

export type ProductFormState = {
  status: "idle" | "ok" | "error";
  message?: string;
  errors?: Partial<Record<"title" | "price" | "category" | "photos" | "description", string>>;
};

const p = t.shop.products;
const CATEGORY_SLUGS = PRODUCT_CATEGORIES.map((c) => c.slug) as [string, ...string[]];

const schema = z.object({
  productId: z.string().min(1).max(40).optional(),
  title: z.string().trim().min(3, "Donne un nom au produit (3 caractères minimum).").max(80),
  description: z.string().trim().max(2000).optional(),
  price: z
    .string()
    .transform((v) => v.replace(/[\s\u00a0\u202f.]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^\d+$/, "Indique un prix en FCFA, sans centimes.")
        .transform(Number)
        .pipe(z.number().int().min(100, "Prix minimum : 100 FCFA.").max(50_000_000, "Prix trop élevé.")),
    ),
  category: z.enum(CATEGORY_SLUGS, { error: "Choisis une catégorie." }),
  available: z.boolean(),
  visible: z.boolean(),
  inProgram: z.boolean(),
  // Ordre final des photos : "e:<id>" (déjà en ligne) ou "n:<i>" (nouveau fichier file_<i>).
  order: z.array(z.string().regex(/^(e:[\w-]{1,40}|n:\d{1,2})$/)).max(MAX_PRODUCT_IMAGES),
});

/** Création ou modification d'un produit de la boutique connectée, photos comprises. */
export async function saveProductAction(_prev: ProductFormState, fd: FormData): Promise<ProductFormState> {
  const { profile, shop } = await requireShop();
  // Mineur confirmé (< 18 ans) : vente bloquée côté serveur.
  if (profile.birthDate && !canWithdrawByAge(profile.birthDate)) {
    return { status: "error", message: "Il faut avoir 18 ans pour publier ou vendre des produits sur Affiliator." };
  }

  let order: unknown = [];
  try {
    order = JSON.parse(String(fd.get("order") ?? "[]"));
  } catch {
    /* validé ci-dessous */
  }
  const parsed = schema.safeParse({
    productId: fd.get("productId") || undefined,
    title: fd.get("title"),
    description: fd.get("description") || undefined,
    price: String(fd.get("price") ?? ""),
    category: fd.get("category"),
    available: fd.get("available") === "on",
    visible: fd.get("visible") === "on",
    inProgram: fd.get("inProgram") === "on",
    order,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    if (field === "order") return { status: "error", errors: { photos: p.tooManyPhotos } };
    return {
      status: "error",
      errors:
        field === "title" || field === "price" || field === "category" || field === "description"
          ? { [field]: issue?.message }
          : undefined,
      message: issue?.message,
    };
  }
  const data = parsed.data;
  const titleContact = findContactInfo(data.title);
  if (titleContact) return { status: "error", errors: { title: CONTACT_BLOCK_MESSAGES[titleContact] } };
  const descContact = findContactInfo(data.description);
  if (descContact) return { status: "error", errors: { description: CONTACT_BLOCK_MESSAGES[descContact] } };
  if (data.order.length === 0) return { status: "error", errors: { photos: p.photoNeeded } };
  if (new Set(data.order).size !== data.order.length) {
    return { status: "error", errors: { photos: "Photo en double détectée." } };
  }

  // Propriété : le produit modifié doit appartenir à cette boutique.
  const existing = data.productId
    ? await db.product.findFirst({ where: { id: data.productId, shopId: shop.id }, include: { images: true } })
    : null;
  if (data.productId && !existing) return { status: "error", message: "Produit introuvable." };

  const existingIds = new Set(existing?.images.map((i) => i.id));
  for (const token of data.order) {
    if (token.startsWith("e:") && !existingIds.has(token.slice(2))) {
      return { status: "error", errors: { photos: "Photo introuvable." } };
    }
  }

  // 1. Envoi des nouvelles photos (avant l'écriture en base ; supprimées si elle échoue).
  const uploaded = new Map<string, string>();
  try {
    for (const token of data.order) {
      if (!token.startsWith("n:")) continue;
      const file = fd.get(`file_${token.slice(2)}`);
      if (!(file instanceof File)) throw new ImageError("Photo manquante.");
      uploaded.set(token, await uploadImage("product-images", shop.id, file));
    }
  } catch (e) {
    await removeImages("product-images", [...uploaded.values()]);
    return {
      status: "error",
      errors: { photos: e instanceof ImageError ? e.message : "Envoi des photos impossible. Réessaie." },
    };
  }

  const fields = {
    title: data.title,
    description: data.description || null,
    price: data.price,
    category: data.category,
    available: data.available,
    visible: data.visible,
    inProgram: data.inProgram,
  };
  const kept = new Set(data.order.filter((tk) => tk.startsWith("e:")).map((tk) => tk.slice(2)));
  const removed = existing?.images.filter((i) => !kept.has(i.id)) ?? [];

  // 2. Écriture en base, en une transaction.
  let productId: string;
  try {
    productId = await db.$transaction(async (tx) => {
      const product = existing
        ? await tx.product.update({ where: { id: existing.id }, data: fields })
        : await tx.product.create({ data: { ...fields, shopId: shop.id } });
      if (removed.length) await tx.productImage.deleteMany({ where: { id: { in: removed.map((i) => i.id) } } });
      for (const [position, token] of data.order.entries()) {
        if (token.startsWith("e:")) {
          await tx.productImage.update({ where: { id: token.slice(2) }, data: { position } });
        } else {
          await tx.productImage.create({
            data: { productId: product.id, url: uploaded.get(token)!, position },
          });
        }
      }
      return product.id;
    });
  } catch (e) {
    await removeImages("product-images", [...uploaded.values()]);
    throw e;
  }

  // 3. Photos retirées : supprimées du stockage une fois la base à jour.
  await removeImages(
    "product-images",
    removed.map((i) => i.url),
  );
  updateTag(`shop:${shop.slug}`);
  if (!existing) redirect(`/boutique/produits?nouveau=${productId}`);
  refresh();
  return { status: "ok", message: p.saved };
}

const toggleSchema = z.object({
  productId: z.string().min(1).max(40),
  field: z.enum(["visible", "available", "inProgram"]),
});

/** Bascule rapide depuis la liste : visible, en stock, dans le programme. */
export async function toggleProductAction(fd: FormData) {
  const { shop } = await requireShop();
  const parsed = toggleSchema.safeParse({ productId: fd.get("productId"), field: fd.get("field") });
  if (!parsed.success) return;
  const { productId, field } = parsed.data;
  const product = await db.product.findFirst({ where: { id: productId, shopId: shop.id } });
  if (!product) return;
  // Un produit retiré par la modération ne peut pas être réaffiché par la boutique.
  if (product.blockedAt && field === "visible") return;
  await db.product.update({ where: { id: product.id }, data: { [field]: !product[field] } });
  updateTag(`shop:${shop.slug}`);
  refresh();
}

/**
 * Suppression : définitive seulement si le produit n'a ni lien, ni commande, ni signalement,
 * ni retrait par la modération (l'historique doit rester vérifiable). Sinon il est masqué.
 */
export async function deleteProductAction(fd: FormData) {
  const { shop } = await requireShop();
  const productId = z.string().min(1).max(40).safeParse(fd.get("productId"));
  if (!productId.success) return;
  const product = await db.product.findFirst({
    where: { id: productId.data, shopId: shop.id },
    include: { images: true, _count: { select: { links: true, orders: true, reports: true } } },
  });
  if (!product) return;
  const { links, orders, reports } = product._count;
  if (links + orders + reports > 0 || product.blockedAt !== null) {
    await db.product.update({ where: { id: product.id }, data: { visible: false } });
    updateTag(`shop:${shop.slug}`);
    redirect("/boutique/produits?archive=1");
  }
  await db.product.delete({ where: { id: product.id } });
  await removeImages(
    "product-images",
    product.images.map((i) => i.url),
  );
  updateTag(`shop:${shop.slug}`);
  redirect("/boutique/produits");
}
