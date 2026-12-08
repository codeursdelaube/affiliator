"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { db } from "@/server/db";
import { requireShop } from "@/server/shop/queries";

export type ProgramFormState = {
  status: "idle" | "ok" | "error";
  message?: string;
  errors?: Partial<Record<"value" | "validationDays", string>>;
};

const intField = (msg: string) =>
  z
    .string()
    .transform((v) => v.replace(/[\s  ]/g, ""))
    .pipe(z.string().regex(/^\d+$/, msg).transform(Number));

const schema = z
  .object({
    type: z.enum(["PERCENT", "FIXED"]),
    value: intField("Indique un nombre entier."),
    validationDays: intField("Indique un nombre de jours.").pipe(
      z.number().int().min(1, "1 jour minimum.").max(60, "60 jours maximum."),
    ),
    requiresApproval: z.boolean(),
    active: z.boolean(),
  })
  .superRefine((d, ctx) => {
    if (d.type === "PERCENT" && (d.value < 1 || d.value > 100)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Entre 1 et 100 %." });
    }
    if (d.type === "FIXED" && (d.value < 1 || d.value > 10_000_000)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Indique un montant en FCFA." });
    }
  });

/** Création ou mise à jour du programme. Les commissions déjà créées restent figées. */
export async function saveProgramAction(_prev: ProgramFormState, fd: FormData): Promise<ProgramFormState> {
  const { shop } = await requireShop();
  const parsed = schema.safeParse({
    type: fd.get("type"),
    value: String(fd.get("value") ?? ""),
    validationDays: String(fd.get("validationDays") ?? ""),
    requiresApproval: fd.get("requiresApproval") === "on",
    active: fd.get("active") === "on",
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    return {
      status: "error",
      errors: field === "value" || field === "validationDays" ? { [field]: issue?.message } : undefined,
      message: issue?.message,
    };
  }
  await db.affiliateProgram.upsert({
    where: { shopId: shop.id },
    create: { ...parsed.data, shopId: shop.id },
    update: parsed.data,
  });
  updateTag(`shop:${shop.slug}`);
  refresh();
  return { status: "ok", message: t.shop.program.saved };
}
