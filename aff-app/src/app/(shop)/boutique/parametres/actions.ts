"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { t } from "@/lib/i18n/fr";
import { toE164 } from "@/lib/phone";
import { RESERVED_SLUGS, slugCandidate, slugify } from "@/lib/slug";
import { requireRole } from "@/server/auth";
import { db } from "@/server/db";
import { ImageError, removeImages, uploadImage } from "@/server/storage";

export type ShopFormState = {
  status: "idle" | "ok" | "error";
  message?: string;
  errors?: Partial<Record<"name" | "slug" | "whatsapp" | "logo", string>>;
};

const schema = z.object({
  name: z.string().trim().min(2, "Indique le nom de ta boutique.").max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(40)
    .refine((s) => s === "" || /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s), t.shop.settings.slugHelp),
  description: z.string().trim().max(600).optional(),
  city: z.string().trim().max(80).optional(),
  country: z.string().length(2),
  phone: z.string().trim().min(6, t.auth.errors.invalidPhone).max(32),
  removeLogo: z.enum(["0", "1"]).default("0"),
});

const s = t.shop.settings;

/** Création ou mise à jour de la boutique du propriétaire connecté (une boutique par compte). */
export async function saveShopAction(_prev: ShopFormState, formData: FormData): Promise<ShopFormState> {
  const profile = await requireRole("SHOP");
  const parsed = schema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") ?? "",
    description: formData.get("description") || undefined,
    city: formData.get("city") || undefined,
    country: formData.get("country"),
    phone: formData.get("phone"),
    removeLogo: formData.get("removeLogo") ?? "0",
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    const key = field === "phone" || field === "country" ? "whatsapp" : field;
    return {
      status: "error",
      errors: key === "name" || key === "slug" || key === "whatsapp" ? { [key]: issue?.message } : undefined,
      message: issue?.message,
    };
  }
  const data = parsed.data;
  const whatsapp = toE164(data.country, data.phone);
  if (!whatsapp) return { status: "error", errors: { whatsapp: t.auth.errors.invalidPhone } };
  if (data.slug && RESERVED_SLUGS.has(data.slug)) return { status: "error", errors: { slug: s.slugReserved } };

  const existing = await db.shop.findUnique({ where: { ownerId: profile.id } });

  // Logo : envoyé avant l'écriture en base, supprimé si l'écriture échoue.
  const logo = formData.get("logo");
  let logoUrl: string | null | undefined;
  if (logo instanceof File && logo.size > 0) {
    try {
      logoUrl = await uploadImage("shop-logos", profile.id, logo);
    } catch (e) {
      return { status: "error", errors: { logo: e instanceof ImageError ? e.message : "Envoi du logo impossible." } };
    }
  } else if (data.removeLogo === "1") {
    logoUrl = null;
  }

  const fields = {
    name: data.name,
    description: data.description || null,
    city: data.city || null,
    whatsapp,
    ...(logoUrl !== undefined ? { logoUrl } : {}),
  };

  try {
    if (existing) {
      const slug = data.slug || existing.slug;
      await db.shop.update({ where: { id: existing.id }, data: { ...fields, slug } });
      if (logoUrl !== undefined && existing.logoUrl && existing.logoUrl !== logoUrl) {
        await removeImages("shop-logos", [existing.logoUrl]);
      }
      updateTag(`shop:${existing.slug}`);
      if (slug !== existing.slug) updateTag(`shop:${slug}`);
    } else {
      // Adresse choisie : doit être libre. Sinon : dérivée du nom, numérotée en cas de doublon.
      const base = data.slug || slugify(data.name);
      let created = false;
      for (let attempt = 0; attempt < (data.slug ? 1 : 8) && !created; attempt++) {
        const slug = slugCandidate(base, attempt);
        if (RESERVED_SLUGS.has(slug)) continue;
        try {
          await db.shop.create({ data: { ...fields, slug, ownerId: profile.id } });
          created = true;
        } catch (e) {
          if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
          const alreadyOwner = await db.shop.findUnique({ where: { ownerId: profile.id }, select: { id: true } });
          if (alreadyOwner) {
            if (logoUrl) await removeImages("shop-logos", [logoUrl]);
            return { status: "error", message: "Tu as déjà une boutique." };
          }
        }
      }
      if (!created) {
        if (logoUrl) await removeImages("shop-logos", [logoUrl]);
        return { status: "error", errors: { slug: s.slugTaken } };
      }
    }
  } catch (e) {
    if (logoUrl) await removeImages("shop-logos", [logoUrl]);
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { status: "error", errors: { slug: s.slugTaken } };
    }
    throw e;
  }

  if (!existing) redirect("/boutique");
  refresh();
  return { status: "ok", message: s.saved };
}
