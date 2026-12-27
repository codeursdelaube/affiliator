import type { ReactNode } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";

/** Photo produit carrée (ou fond « Photo du produit » si absente), style e-commerce moderne. */
export function ProductThumb({
  url,
  alt,
  sizes,
  className = "",
  priority,
  zoom = false,
  overlay,
}: {
  url: string | null | undefined;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  /** Zoom léger au survol d'un parent `group`. */
  zoom?: boolean;
  /** Badges éventuels superposés en haut / en bas de la photo. */
  overlay?: ReactNode;
}) {
  return (
    <div className={`relative aspect-square overflow-hidden rounded-2xl bg-photo ${className}`}>
      {url ? (
        <Image
          src={url}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className={`object-cover ${zoom ? "transition-transform duration-300 ease-out group-hover:scale-[1.04]" : ""}`}
        />
      ) : (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-2 text-center text-xs font-medium text-muted">
          <ImageOff size={20} strokeWidth={1.8} aria-hidden="true" />
          Photo à venir
        </span>
      )}
      {overlay}
    </div>
  );
}
