import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { t } from "@/lib/i18n/fr";
import { splitE164 } from "@/lib/phone";
import { homeForRoles, isProfileComplete } from "@/lib/profile-rules";
import { requireSession } from "@/server/auth";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: "Bienvenue", robots: { index: false } };

export default function BienvenuePage(props: PageProps<"/bienvenue">) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[520px] flex-col gap-7 px-6 py-8">
      <Logo />
      <div className="mt-4 flex flex-col gap-2.5">
        <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold">{t.welcome.title}</h1>
        <p className="m-0 text-base leading-normal text-text-2">{t.welcome.subtitle}</p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-line" aria-hidden="true" />}>
        <WelcomeGate searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function WelcomeGate({ searchParams }: { searchParams: PageProps<"/bienvenue">["searchParams"] }) {
  const profile = await requireSession("/bienvenue");
  if (isProfileComplete(profile)) redirect(homeForRoles(profile.roles));
  const role = (await searchParams).role;
  return (
    <WelcomeForm
      defaultRole={role === "boutique" ? "SHOP" : role === "affilie" ? "AFFILIATE" : undefined}
      defaultName={profile.fullName}
      defaultCity={profile.city ?? ""}
      defaultPhone={splitE164(profile.phone)}
    />
  );
}
