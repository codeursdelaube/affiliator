import Image from "next/image";

/** Photo produit carrée (ou fond « Photo du produit » si absente), rayon 12–16px. */
export function ProductThumb({
  url,
  alt,
  sizes,
  className = "",
  priority,
}: {
  url: string | null | undefined;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={`relative aspect-square overflow-hidden rounded-xl bg-photo ${className}`}>
      {url ? (
        <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-xs text-muted">
          Photo du produit
        </span>
      )}
    </div>
  );
}
