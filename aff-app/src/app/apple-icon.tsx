import { ImageResponse } from "next/og";
import { BrandIcon } from "@/components/brand/brand-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Icône d'écran d'accueil iOS (iOS arrondit lui-même les coins). */
export default function AppleIcon() {
  return new ImageResponse(<BrandIcon size={180} padding={20} rounded={false} />, size);
}
