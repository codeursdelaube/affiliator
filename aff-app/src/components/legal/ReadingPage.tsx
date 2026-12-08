import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";

export type ReadingSection = { id: string; title: string; body: ReactNode };

/** Page de lecture (charte, conditions) : 720px max, titres Bricolage, sommaire. */
export function ReadingPage({
  kicker,
  title,
  intro,
  notice,
  sections,
}: {
  kicker: string;
  title: string;
  intro: string;
  notice?: ReactNode;
  sections: ReadingSection[];
}) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Logo />
        <Link href="/" className="flex min-h-11 items-center gap-1.5 text-sm font-semibold">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Accueil
        </Link>
      </header>
      <main className="mx-auto flex max-w-[720px] flex-col gap-8 px-4 pt-6 pb-20 sm:px-6">
        <div className="flex flex-col gap-3">
          <span className="text-sm font-bold tracking-[1px] text-gold-text uppercase">{kicker}</span>
          <h1 className="m-0 text-[clamp(30px,5vw,42px)] leading-[1.1] font-extrabold">{title}</h1>
          <p className="m-0 text-[17px] leading-[1.6] text-text-2">{intro}</p>
          {notice}
        </div>
        <nav aria-label="Sommaire" className="rounded-[18px] border border-line bg-surface p-5">
          <h2 className="m-0 mb-3 text-base font-extrabold">Sommaire</h2>
          <ol className="m-0 flex flex-col gap-1.5 pl-5 text-[15px]">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map((s) => (
          <section
            key={s.id}
            id={s.id}
            className="flex scroll-mt-6 flex-col gap-3 text-base leading-[1.6] text-text-2"
          >
            <h2 className="m-0 text-2xl font-extrabold text-text">{s.title}</h2>
            {s.body}
          </section>
        ))}
      </main>
    </div>
  );
}
