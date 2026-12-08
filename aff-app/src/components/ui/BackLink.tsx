import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-green-dark no-underline"
    >
      <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
      {children}
    </Link>
  );
}
