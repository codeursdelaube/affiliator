"use client";

import { useEffect } from "react";
import { buttonClass } from "@/components/ui/Button";

/** Erreur inattendue dans une page : message simple, nouvel essai possible. */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-[520px] flex-col items-start justify-center gap-4 px-4 py-16 sm:px-6">
      <h1 className="m-0 text-[28px] leading-tight font-extrabold">Un souci est survenu</h1>
      <p className="m-0 text-[17px] text-text-2">
        Rien n’a été perdu. Réessaie dans un instant ; si ça continue, écris-nous depuis la page Contact.
      </p>
      {error.digest ? <p className="m-0 font-mono text-xs text-muted">Code : {error.digest}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className={buttonClass("primary", "md")}>
          Réessayer
        </button>
        <a href="/contact" className={buttonClass("ghost", "md")}>
          Contact
        </a>
      </div>
    </main>
  );
}
