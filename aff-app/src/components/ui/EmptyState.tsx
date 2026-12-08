import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** État vide (DESIGN.md §6) : icône 40px dans un rond vert doux, titre, phrase, action. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[20px] border border-line bg-surface px-6 py-10 text-center">
      <span className="flex size-[72px] items-center justify-center rounded-full bg-wa-soft text-green-dark">
        <Icon size={40} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 className="m-0 text-[19px] font-extrabold">{title}</h2>
      <p className="m-0 max-w-sm text-[15px] text-text-2">{text}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
