import { ImageResponse } from "next/og";
import { BrandIcon } from "@/components/brand/brand-icon";

export const contentType = "image/png";

/** Icônes PWA : 192, 512 et « maskable » (logo dans la zone sûre, fond plein). */
export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
    { id: "maskable", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const key = String(await id);
  if (key === "maskable") {
    return new ImageResponse(<BrandIcon size={512} padding={80} rounded={false} />, { width: 512, height: 512 });
  }
  const size = key === "512" ? 512 : 192;
  return new ImageResponse(<BrandIcon size={size} />, { width: size, height: size });
}
