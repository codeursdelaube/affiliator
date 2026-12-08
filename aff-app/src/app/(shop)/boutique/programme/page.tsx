import type { Metadata } from "next";
import { t } from "@/lib/i18n/fr";
import { getSettings } from "@/server/settings";
import { requireShop } from "@/server/shop/queries";
import { ProgramForm } from "./ProgramForm";

export const metadata: Metadata = { title: "Programme d'affiliation" };

export default async function ProgramPage() {
  const { shop } = await requireShop();
  const settings = await getSettings();
  const program = shop.program;
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">{t.shop.program.title}</h1>
        <p className="m-0 text-text-2">{t.shop.program.intro}</p>
      </div>
      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <ProgramForm
          isNew={!program}
          platformRateBps={settings.platformRateBps}
          initial={{
            type: program?.type ?? "PERCENT",
            value: program ? String(program.value) : "10",
            validationDays: String(program?.validationDays ?? settings.defaultValidationDays),
            requiresApproval: program?.requiresApproval ?? false,
            active: program?.active ?? true,
          }}
        />
      </section>
    </div>
  );
}
