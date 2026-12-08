import "server-only";
import { nanoid } from "nanoid";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/**
 * Envoi d'images vers Supabase Storage, uniquement depuis le serveur (clé secrète).
 * Les images sont déjà redimensionnées en WebP dans le navigateur ; on revérifie ici
 * le type réel (octets magiques) et la taille, sans jamais faire confiance au client.
 */
export type Bucket = "product-images" | "shop-logos";

export const MAX_IMAGE_BYTES: Record<Bucket, number> = {
  "product-images": 2 * 1024 * 1024,
  "shop-logos": 1024 * 1024,
};

const SIGNATURES: { mime: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
  {
    mime: "image/webp",
    ext: "webp",
    test: (b) =>
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 && // RIFF
      b[8] === 0x57 &&
      b[9] === 0x45 &&
      b[10] === 0x42 &&
      b[11] === 0x50, // WEBP
  },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    ext: "png",
    test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
];

export class ImageError extends Error {}

/** Vérifie un fichier reçu : type réel et taille. Retourne ses octets et son type. */
export async function readImage(file: File, bucket: Bucket) {
  if (file.size === 0) throw new ImageError("Image vide.");
  if (file.size > MAX_IMAGE_BYTES[bucket]) throw new ImageError("Image trop lourde.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = SIGNATURES.find((s) => s.test(bytes));
  if (!kind) throw new ImageError("Format d'image non pris en charge (WebP, JPEG ou PNG).");
  return { bytes, ...kind };
}

/** Envoie l'image sous `prefix/<id>.<ext>` et retourne son URL publique. */
export async function uploadImage(bucket: Bucket, prefix: string, file: File): Promise<string> {
  const { bytes, mime, ext } = await readImage(file, bucket);
  const path = `${prefix}/${nanoid(12)}.${ext}`;
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
    contentType: mime,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(`Envoi de l'image impossible : ${error.message}`);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Chemin dans le bucket d'une URL publique de ce projet, sinon null (ex. images de démo locales). */
export function storagePathFromUrl(bucket: Bucket, url: string): string | null {
  const prefix = `${env().SUPABASE_URL.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/`;
  return url.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : null;
}

/** Supprime des images (au mieux : une erreur n'empêche pas l'opération principale). */
export async function removeImages(bucket: Bucket, urls: string[]) {
  const paths = urls.map((u) => storagePathFromUrl(bucket, u)).filter((p): p is string => !!p);
  if (paths.length === 0) return;
  const { error } = await createSupabaseAdminClient().storage.from(bucket).remove(paths);
  if (error) console.error("[storage] suppression partielle :", error.message);
}
