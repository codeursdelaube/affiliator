"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ICONS, isActive, type NavItem } from "./icons";

/** Barre d'onglets mobile (DESIGN.md §6) : 4 onglets, icône 22px + libellé 12px, actif vert foncé. */
export function BottomNav({ items, root }: { items: readonly NavItem[]; root: string }) {
  return (
    <nav
      aria-label="Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <Suspense fallback={<Tabs items={items} root={root} pathname={null} />}>
        <LiveTabs items={items} root={root} />
      </Suspense>
    </nav>
  );
}

function LiveTabs(props: { items: readonly NavItem[]; root: string }) {
  return <Tabs {...props} pathname={usePathname()} />;
}

function Tabs({
  items,
  root,
  pathname,
}: {
  items: readonly NavItem[];
  root: string;
  pathname: string | null;
}) {
  return (
    <ul className="m-0 grid list-none grid-cols-4 p-0">
      {items.map((item) => {
        const Icon = NAV_ICONS[item.icon];
        const active = pathname !== null && isActive(pathname, item.href, root);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs no-underline transition-transform duration-100 active:scale-95 ${active ? "font-bold text-green-dark" : "font-medium text-muted"}`}
            >
              <Icon size={22} strokeWidth={2} aria-hidden="true" />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
