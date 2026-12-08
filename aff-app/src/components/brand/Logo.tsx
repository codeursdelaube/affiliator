import Link from "next/link";
import { APP_NAME } from "@/config/settings";

/** Pictogramme : bulle de discussion verte + maillon jaune (le lien qui rapporte). */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path
        d="M20 3C10.6 3 3 10.1 3 18.9c0 3.4 1.1 6.5 3.1 9.1L4.6 36l8.4-2.7c2.1.9 4.5 1.4 7 1.4 9.4 0 17-7.1 17-15.8S29.4 3 20 3Z"
        fill="#25D366"
      />
      <rect x="11" y="15.5" width="11" height="7" rx="3.5" fill="none" stroke="#fff" strokeWidth="2.6" />
      <rect x="18" y="15.5" width="11" height="7" rx="3.5" fill="none" stroke="#C98A00" strokeWidth="2.6" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2" aria-label={`${APP_NAME} — accueil`}>
      <LogoMark />
      <span className="text-lg font-extrabold tracking-tight">
        Affili<span className="text-primary">ator</span>
      </span>
    </Link>
  );
}
