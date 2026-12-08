import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { signOutAction } from "@/app/(public)/connexion/actions";
import { Logo } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui/Avatar";
import type { Role } from "@/generated/prisma/client";
import { t } from "@/lib/i18n/fr";
import { getCurrentProfile, requireRole } from "@/server/auth";
import { BottomNav } from "./BottomNav";
import type { NavBadges, NavItem } from "./icons";
import { MobileTopNav, SideNav } from "./SideNav";

/**
 * Gabarit d'un espace connecté : menu latéral (ordinateur), barre du haut + onglets (mobile).
 * Le contenu ne s'affiche qu'après vérification du rôle côté serveur (sous <Suspense>).
 */
export function AreaShell({
  role,
  root,
  nav,
  bottomNav,
  accountHref,
  variant = "light",
  sideHeader,
  navBadges,
  children,
}: {
  role: Role;
  root: string;
  nav: readonly NavItem[];
  bottomNav?: readonly NavItem[];
  accountHref: string;
  variant?: "light" | "admin";
  /** En-tête du menu latéral (par défaut : logo). */
  sideHeader?: ReactNode;
  /** Pastilles du menu latéral (promesse, lue sous Suspense). */
  navBadges?: Promise<NavBadges>;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-bg">
      <SideNav
        items={nav}
        root={root}
        variant={variant}
        header={sideHeader ?? <Logo href={root} />}
        badges={navBadges}
        footer={
          <Suspense fallback={null}>
            <AccountFooter current={role} variant={variant} />
          </Suspense>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 md:hidden">
          <Logo href={root} />
          <Link
            href={accountHref}
            aria-label="Mon compte"
            className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-line-strong text-text"
          >
            <UserRound size={20} strokeWidth={2} aria-hidden="true" />
          </Link>
        </header>
        {bottomNav ? null : <MobileTopNav items={nav} root={root} />}
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-10">
          <Suspense fallback={<PageSkeleton />}>
            <RoleGate role={role}>{children}</RoleGate>
          </Suspense>
        </main>
      </div>
      {bottomNav ? <BottomNav items={bottomNav} root={root} /> : null}
    </div>
  );
}

async function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  await requireRole(role);
  return <>{children}</>;
}

const SPACES: { role: Role; href: string; label: string }[] = [
  { role: "SHOP", href: "/boutique", label: t.areas.switchToShop },
  { role: "AFFILIATE", href: "/affilie", label: t.areas.switchToAffiliate },
  { role: "ADMIN", href: "/admin", label: t.areas.switchToAdmin },
];

/** Bas du menu latéral : utilisateur, autres espaces, déconnexion. */
async function AccountFooter({ current, variant }: { current: Role; variant: "light" | "admin" }) {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  const others = SPACES.filter((s) => s.role !== current && profile.roles.includes(s.role));
  const muted = variant === "admin" ? "text-white/70" : "text-muted";
  const link =
    variant === "admin" ? "text-white hover:text-gold-light" : "text-green-dark hover:text-green-darker";
  return (
    <div
      className={`flex flex-col gap-3 border-t pt-4 ${variant === "admin" ? "border-white/15" : "border-line"}`}
    >
      <div className="flex items-center gap-3 px-2">
        <Avatar name={profile.fullName} size={36} />
        <span className="min-w-0 truncate text-sm font-semibold">{profile.fullName}</span>
      </div>
      {others.map((s) => (
        <Link key={s.href} href={s.href} className={`px-2 text-sm font-semibold ${link}`}>
          {s.label}
        </Link>
      ))}
      <form action={signOutAction}>
        <button
          type="submit"
          className={`flex min-h-11 items-center gap-2 px-2 text-sm font-medium ${muted}`}
        >
          <LogOut size={18} strokeWidth={2} aria-hidden="true" />
          {t.areas.logout}
        </button>
      </form>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-busy="true" aria-label={t.areas.loading}>
      <div className="h-8 w-56 rounded-lg bg-line" />
      <div className="h-40 rounded-[20px] bg-line" />
      <div className="h-24 rounded-[20px] bg-line" />
    </div>
  );
}
