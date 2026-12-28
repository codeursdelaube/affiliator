import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { t } from "@/lib/i18n/fr";
import { homeForRoles, isProfileComplete, safeNext } from "@/lib/profile-rules";
import { getCurrentProfile } from "@/server/auth";
import { ConnexionForm } from "./ConnexionForm";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default function ConnexionPage(props: PageProps<"/connexion">) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col gap-7 px-6 py-8">
      <Logo />
      <div className="mt-6 flex flex-col gap-2.5">
        <h1 className="m-0 text-[34px] leading-[1.1] font-extrabold">{t.auth.title}</h1>
        <p className="m-0 text-base leading-normal text-text-2">{t.auth.subtitle}</p>
      </div>
      <Suspense fallback={<FormSkeleton />}>
        <ConnexionGate searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

/** Lit la session : un utilisateur déjà connecté est envoyé vers son espace. */
async function ConnexionGate({ searchParams }: { searchParams: PageProps<"/connexion">["searchParams"] }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const next = safeNext(one(params.next)) ?? undefined;
  const role =
    one(params.role) === "boutique" || one(params.role) === "affilie" ? one(params.role) : undefined;

  const profile = await getCurrentProfile();
  if (profile && profile.status === "ACTIVE") {
    const welcome = role ? `/bienvenue?role=${role}` : "/bienvenue";
    redirect(isProfileComplete(profile) ? (next ?? homeForRoles(profile.roles)) : welcome);
  }
  return <ConnexionForm next={next} role={role} error={ERRORS[one(params.erreur) ?? ""]} />;
}

/** Erreurs transmises par l'adresse (?erreur=…) : retour Google, lien email, compte suspendu. */
const ERRORS: Record<string, string> = {
  suspendu: t.auth.suspended,
  google: t.auth.errors.googleFailed,
  lien: t.auth.errors.linkExpired,
  trop: t.auth.errors.tooMany,
};

function FormSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-hidden="true">
      <div className="h-4 w-40 rounded bg-line" />
      <div className="h-14 rounded-[14px] bg-line" />
      <div className="h-14 rounded-[14px] bg-line" />
    </div>
  );
}
