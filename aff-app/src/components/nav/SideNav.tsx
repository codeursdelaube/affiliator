"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, type ReactNode } from "react";
import { NAV_ICONS, isActive, type NavBadges, type NavItem } from "./icons";

/** Menu latéral ordinateur (240px, liens 44px). Variante admin : fond vert encre. */
export function SideNav({
  items,
  root,
  variant = "light",
  header,
  footer,
  badges,
}: {
  items: readonly NavItem[];
  root: string;
  variant?: "light" | "admin";
  header: ReactNode;
  footer?: ReactNode;
  /** Pastilles chargées côté serveur (promesse lue sous Suspense). */
  badges?: Promise<NavBadges>;
}) {
  const admin = variant === "admin";
  return (
    <aside
      className={`sticky top-0 hidden h-screen w-60 flex-none flex-col gap-6 border-r p-4 md:flex ${admin ? "border-green-ink bg-green-ink text-white" : "border-line bg-surface"}`}
    >
      <div className="px-2 pt-2">{header}</div>
      <nav aria-label="Navigation" className="flex-1">
        {/* usePathname sous <Suspense> : le cadre reste prérendu, l'état actif arrive ensuite. */}
        <Suspense fallback={<Links items={items} root={root} admin={admin} pathname={null} />}>
          <LiveLinks items={items} root={root} admin={admin} badges={badges} />
        </Suspense>
      </nav>
      {footer}
    </aside>
  );
}

type LinksProps = { items: readonly NavItem[]; root: string; admin: boolean };

function LiveLinks({ badges, ...props }: LinksProps & { badges?: Promise<NavBadges> }) {
  const pathname = usePathname();
  const resolved = badges ? use(badges) : undefined;
  return <Links {...props} pathname={pathname} badges={resolved} />;
}

const BADGE_TONE = {
  gold: "bg-gold-light text-[#1f1600]",
  danger: "bg-danger-soft text-danger",
} as const;

function Links({
  items,
  root,
  admin,
  pathname,
  badges,
}: LinksProps & { pathname: string | null; badges?: NavBadges }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((item) => {
        const Icon = NAV_ICONS[item.icon];
        const active = pathname !== null && isActive(pathname, item.href, root);
        const tone = admin
          ? active
            ? "bg-green-dark font-semibold text-white"
            : "text-white/80 hover:bg-white/10 hover:text-white"
          : active
            ? "bg-wa-soft font-semibold text-green-dark"
            : "text-text-2 hover:bg-bg hover:text-text";
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] no-underline ${tone}`}
            >
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
              {item.label}
              {badges?.[item.href] ? (
                <span
                  className={`ml-auto rounded-full px-2 py-px text-xs font-bold ${BADGE_TONE[badges[item.href].tone]}`}
                >
                  {badges[item.href].text}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Menu mobile des espaces sans barre d'onglets (admin) : liens en ligne, défilement horizontal. */
export function MobileTopNav({ items, root }: { items: readonly NavItem[]; root: string }) {
  return (
    <nav aria-label="Navigation" className="border-b border-line bg-surface md:hidden">
      <Suspense fallback={<TopLinks items={items} root={root} pathname={null} />}>
        <LiveTopLinks items={items} root={root} />
      </Suspense>
    </nav>
  );
}

function LiveTopLinks(props: { items: readonly NavItem[]; root: string }) {
  return <TopLinks {...props} pathname={usePathname()} />;
}

function TopLinks({ items, root, pathname }: { items: readonly NavItem[]; root: string; pathname: string | null }) {
  return (
    <ul className="m-0 flex list-none gap-1 overflow-x-auto px-3 py-2">
      {items.map((item) => {
        const active = pathname !== null && isActive(pathname, item.href, root);
        return (
          <li key={item.href} className="flex-none">
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex h-10 items-center rounded-full px-3.5 text-sm font-semibold no-underline ${
                active ? "bg-green-dark text-white" : "text-text-2 hover:bg-bg"
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
