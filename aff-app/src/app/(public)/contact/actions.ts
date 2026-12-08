"use server";

import { z } from "zod";
import { t } from "@/lib/i18n/fr";
import { normalizeContact } from "@/lib/contact";
import { createContactMessage } from "@/server/contact";
import { clientFingerprint } from "@/server/fingerprint";
import { LIMITS, rateLimit } from "@/server/rate-limit";

export type ContactState = { status: "idle" | "ok" | "error"; message?: string };

const TOPICS = ["order", "money", "account", "shop", "data", "other"] as const;

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  contact: z.string().trim().min(5).max(120),
  topic: z.enum(TOPICS),
  message: z.string().trim().min(10).max(2000),
  website: z.string().max(0).optional(), // piège à robots : champ caché, doit rester vide
});

/** Formulaire de contact (sans compte), limité par empreinte. */
export async function contactAction(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const parsed = schema.safeParse({
    name: fd.get("name") ?? "",
    contact: fd.get("contact") ?? "",
    topic: fd.get("topic"),
    message: fd.get("message") ?? "",
    website: fd.get("website") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: t.contact.error };
  const contact = normalizeContact(parsed.data.contact);
  if (!contact) return { status: "error", message: t.contact.error };
  const [limit, windowSeconds] = LIMITS.contactPerClient;
  if (!(await rateLimit(`contact:${await clientFingerprint()}`, limit, windowSeconds))) {
    return { status: "error", message: t.contact.rate };
  }
  try {
    await createContactMessage({ name: parsed.data.name, contact, topic: parsed.data.topic, message: parsed.data.message });
  } catch (error) {
    console.error("contactAction", error);
    return { status: "error", message: t.contact.error };
  }
  return { status: "ok", message: t.contact.sent };
}
