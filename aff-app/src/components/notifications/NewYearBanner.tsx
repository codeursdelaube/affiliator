"use client";

import { Sparkles, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { isNewYearDay, newYearMessage } from "@/lib/notifications";

const STORAGE_PREFIX = "aff_new_year_seen_";
const subscribe = () => () => {};

function getClientYear(): number | null {
  const now = new Date();
  if (!isNewYearDay(now)) return null;
  const currentYear = now.getUTCFullYear();
  try {
    if (window.localStorage.getItem(`${STORAGE_PREFIX}${currentYear}`) === "1") return null;
  } catch {
    // ignore storage errors
  }
  return currentYear;
}

/**
 * Bannière de vœux affichée automatiquement une seule fois par an, le 1er janvier.
 */
export function NewYearBanner() {
  const year = useSyncExternalStore(subscribe, getClientYear, () => null);
  const [dismissed, setDismissed] = useState(false);

  if (year === null || dismissed) return null;
  const msg = newYearMessage(year);

  function dismiss() {
    if (year !== null) {
      try {
        window.localStorage.setItem(`${STORAGE_PREFIX}${year}`, "1");
      } catch {
        // ignore storage errors
      }
    }
    setDismissed(true);
  }

  return (
    <div
      role="status"
      aria-label={msg.title}
      className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-gold-border bg-gold-tint p-4"
    >
      <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-gold text-gold-deep">
        <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-[1_1_220px]">
        <strong className="block font-display text-base font-extrabold text-gold-deep">{msg.title}</strong>
        <span className="block text-sm text-gold-ink">{msg.body}</span>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fermer les vœux"
        className="ml-auto flex size-9 flex-none items-center justify-center rounded-xl text-gold-ink hover:bg-gold-soft"
      >
        <X size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
