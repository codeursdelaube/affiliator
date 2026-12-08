import {
  Footprints,
  Headphones,
  type LucideIcon,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  Watch,
} from "lucide-react";
import type { CategorySlug } from "@/config/settings";

const ICONS: Record<CategorySlug, LucideIcon> = {
  mode: Shirt,
  beaute: Sparkles,
  telephones: Smartphone,
  electronique: Headphones,
  accessoires: Watch,
  chaussures: Footprints,
  maison: Sofa,
  alimentation: ShoppingBasket,
};

export function CategoryIcon({ slug, className = "size-5" }: { slug: CategorySlug; className?: string }) {
  const Icon = ICONS[slug];
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />;
}
