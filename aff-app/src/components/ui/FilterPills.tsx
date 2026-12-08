import Link from "next/link";

/** Pastilles de filtre (38px) ; active = vert foncé, texte blanc. Navigation par liens. */
export function FilterPills({
  items,
  label,
}: {
  items: { href: string; label: string; count?: number; active: boolean }[];
  label: string;
}) {
  return (
    <nav aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`inline-flex h-[38px] flex-none items-center gap-2 rounded-full px-4 text-sm font-semibold no-underline ${
            item.active
              ? "bg-green-dark text-white"
              : "border-[1.5px] border-line-strong bg-surface text-text hover:bg-bg"
          }`}
        >
          {item.label}
          {item.count !== undefined ? (
            <span
              className={`rounded-full px-2 text-xs font-bold ${item.active ? "bg-white/20" : "bg-bg text-muted"}`}
            >
              {item.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
