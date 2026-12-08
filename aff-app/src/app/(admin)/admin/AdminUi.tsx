import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/lib/i18n/fr";

/** Petits éléments communs aux pages admin (composants serveur). */

export function AdminSearch({
  action,
  q,
  placeholder,
  hidden = {},
}: {
  action: string;
  q: string;
  placeholder: string;
  hidden?: Record<string, string>;
}) {
  return (
    <form role="search" action={action} className="flex gap-2">
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label htmlFor="q" className="sr-only">
        {t.admin.common.search}
      </label>
      <div className="relative flex-1">
        <Search
          size={18}
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input id="q" name="q" type="search" defaultValue={q} placeholder={placeholder} className="field pl-11" />
      </div>
      <button type="submit" className="sr-only">
        {t.admin.common.search}
      </button>
    </form>
  );
}

const PILL = {
  green: "bg-green-dark text-white",
  soft: "bg-wa-soft text-green-dark",
  gold: "bg-gold-soft text-[#5c4300]",
  danger: "bg-danger-soft text-danger",
  muted: "bg-[#eef1ed] text-muted",
} as const;

export function Pill({ tone, children }: { tone: keyof typeof PILL; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${PILL[tone]}`}>
      {children}
    </span>
  );
}

export function PageTitle({ title, intro, aside }: { title: string; intro?: string; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{title}</h1>
        {intro ? <p className="m-0 text-sm text-muted">{intro}</p> : null}
      </div>
      {aside}
    </div>
  );
}

export function queryString(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  return typeof v === "string" ? v.trim().slice(0, 80) : "";
}
