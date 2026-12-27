import {
  Bell,
  ChartColumn,
  House,
  Link,
  Mail,
  MessageCircle,
  ScrollText,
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
  Bell,
  ChartColumn,
  House,
  Link,
  Mail,
  MessageCircle,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SquareCheck,
  User,
  Users,
  Wallet,
} satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof NAV_ICONS };

/** Pastilles à côté d'un lien du menu (ex. « 4 à vérifier »), par href. */
export type NavBadges = Record<string, { text: string; tone: "gold" | "danger" }>;

/** Actif si le chemin est exactement le lien, ou une sous-page (sauf pour la racine de l'espace). */
export function isActive(pathname: string, href: string, root: string): boolean {
  if (href === root) return pathname === root;
  return pathname === href || pathname.startsWith(`${href}/`);
}
