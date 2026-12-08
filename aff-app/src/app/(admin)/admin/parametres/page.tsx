import type { Metadata } from "next";
import { t } from "@/lib/i18n/fr";
import { requireRole } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { PageTitle } from "../AdminUi";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Paramètres" };

/** Paramètres de la plateforme (table Setting), modifiés avec trace au journal d'audit. */
export default async function AdminSettingsPage() {
  await requireRole("ADMIN");
  const settings = await getSettings();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle title={t.admin.settings.title} intro={t.admin.settings.intro} />
      <SettingsForm settings={settings} />
    </div>
  );
}
