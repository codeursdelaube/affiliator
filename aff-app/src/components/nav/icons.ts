import {
  ChartColumn,
  House,
  Link,
  MessageCircle,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SquareCheck,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export const NAV_ICONS = {
  ChartColumn,
  House,
  Link,
  MessageCircle,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SquareCheck,
  User,
  Users,
  Wallet,
} satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof NAV_ICONS };

/** Actif si le chemin est exactement le lien, ou une sous-page (sauf pour la racine de l'espace). */
export function isActive(pathname: string, href: string, root: string): boolean {
  if (href === root) return pathname === root;
  return pathname === href || pathname.startsWith(`${href}/`);
}
