import type { Metadata } from "next";
import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="mx-auto flex w-full max-w-[1200px] px-4 py-5 sm:px-6">
        <Logo />
      </header>
      <main className="mx-auto flex max-w-[520px] flex-1 flex-col items-start justify-center gap-4 px-4 pb-20 sm:px-6">
        <span className="text-sm font-bold tracking-[1px] text-gold-text uppercase">Erreur 404</span>
        <h1 className="m-0 text-[32px] leading-tight font-extrabold">Cette page n’existe pas</h1>
        <p className="m-0 text-[17px] text-text-2">
          Le lien est peut-être incomplet, ou le produit n’est plus en ligne. Demande à la personne qui te l’a
          envoyé de le partager à nouveau.
        </p>
        <ButtonLink href="/">Retour à l’accueil</ButtonLink>
      </main>
    </div>
  );
}
