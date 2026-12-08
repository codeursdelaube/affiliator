/**
 * Redimensionnement côté navigateur avant envoi (section 9) : côté le plus long ≤ maxSize, WebP.
 * Réduit le poids envoyé en 3G ; le serveur revérifie type et taille.
 */
export async function resizeImage(file: File, maxSize = 1600, quality = 0.82): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  // Navigateurs sans encodeur WebP : repli en JPEG.
  const out =
    blob && blob.type === "image/webp"
      ? blob
      : await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!out) throw new Error("Conversion de l'image impossible");
  const ext = out.type === "image/webp" ? "webp" : "jpg";
  return new File([out], `${file.name.replace(/\.[^.]+$/, "") || "photo"}.${ext}`, { type: out.type });
}

export const ACCEPTED_IMAGES = "image/jpeg,image/png,image/webp,image/heic,image/heif";
