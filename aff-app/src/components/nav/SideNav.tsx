"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { NAV_ICONS, isActive, type NavItem } from "./icons";

/** Menu latéral ordinateur (240px, liens 44px). Variante admin : fond vert encre. */
export function SideNav({
  items,
  root,
  variant = "light",
  header,
  footer,
}: {
  items: readonly NavItem[];
  root: string;
  variant?: "light" | "admin";
  header: ReactNode;
  footer?: ReactNode;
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
          <LiveLinks items={items} root={root} admin={admin} />
        </Suspense>
      </nav>
      {footer}
    </aside>
  );
}

type LinksProps = { items: readonly NavItem[]; root: string; admin: boolean };

function LiveLinks(props: LinksProps) {
  return <Links {...props} pathname={usePathname()} />;
}

function Links({ items, root, admin, pathname }: LinksProps & { pathname: string | null }) {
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
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
