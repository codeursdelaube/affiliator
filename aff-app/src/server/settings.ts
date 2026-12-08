import "server-only";
import { DEFAULT_SETTINGS, type SettingKey } from "@/config/settings";
import { db } from "@/server/db";

export type Settings = { -readonly [K in SettingKey]: (typeof DEFAULT_SETTINGS)[K] };

/** Paramètres en vigueur (table Setting), avec repli sur les valeurs par défaut. */
export async function getSettings(): Promise<Settings> {
  const rows = await db.setting.findMany();
  const settings = { ...DEFAULT_SETTINGS } as Settings;
  for (const row of rows) {
    if (!(row.key in DEFAULT_SETTINGS)) continue;
    const key = row.key as SettingKey;
    const fallback = DEFAULT_SETTINGS[key];
    if (typeof row.value === typeof fallback) (settings as Record<string, unknown>)[key] = row.value;
  }
  return settings;
}
