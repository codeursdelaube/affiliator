import "server-only";
import { db } from "@/server/db";

/** Message de la page Contact (visiteur sans compte). */
export async function createContactMessage(input: {
  name: string;
  contact: string;
  topic: string;
  message: string;
}): Promise<void> {
  await db.contactMessage.create({ data: input });
}
