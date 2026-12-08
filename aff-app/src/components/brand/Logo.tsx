import Link from "next/link";
import { Link as LinkIcon } from "lucide-react";
import { APP_NAME } from "@/config/settings";

/** Logo provisoire (DESIGN.md §5) : carré arrondi vert WhatsApp + icône Link en vert encre. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-xl bg-wa"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <LinkIcon className="text-green-ink" size={Math.round(size * 0.55)} strokeWidth={2.2} />
    </span>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 text-text no-underline">
      <LogoMark />
      <span className="font-display text-[22px] font-extrabold">{APP_NAME}</span>
    </Link>
  );
}
