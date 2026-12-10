"use client";

import { UserRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { t } from "@/lib/i18n/fr";

/**
 * Menu du compte sur mobile (bouton rond en haut à droite) : compte, autres espaces, déconnexion.
 * `<details>` natif (fonctionne sans JavaScript) ; refermé à chaque changement de page,
 * au clic à l'extérieur et avec Échap.
 */
export function MobileAccountMenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label={t.areas.openMenu}
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border-[1.5px] border-line-strong text-text [&::-webkit-details-marker]:hidden"
      >
        <UserRound size={20} strokeWidth={2} aria-hidden="true" />
      </summary>
      <div className="absolute top-[calc(100%+8px)] right-0 z-50 flex w-64 flex-col gap-1 rounded-2xl border border-line bg-surface p-2">
        {children}
      </div>
    </details>
  );
}
