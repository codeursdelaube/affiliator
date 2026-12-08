"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClass, type ButtonVariant } from "@/components/ui/Button";
import { t } from "@/lib/i18n/fr";

/** Copie dans le presse-papiers ; l'icône devient une coche « Copié ! » pendant 1,5 s (DESIGN.md §7). */
export function CopyButton({
  value,
  label = t.affiliate.kit.copy,
  variant = "primary",
  className = "",
}: {
  value: string;
  label?: string;
  variant?: ButtonVariant;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Navigateurs anciens ou contexte non sécurisé : sélection manuelle.
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
  }

  const Icon = copied ? Check : Copy;
  return (
    <button type="button" onClick={copy} className={buttonClass(variant, "md", `flex-none ${className}`)}>
      <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
      <span aria-live="polite">{copied ? t.affiliate.kit.copied : label}</span>
    </button>
  );
}

/** Lien en pointillés verts + bouton « Copier » (DESIGN.md §6 CopyField). */
export function CopyField({ value }: { value: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <code className="min-w-0 flex-1 rounded-xl border-[1.5px] border-dashed border-[#7fd9a0] bg-wa-tint px-3.5 py-3 font-sans text-[15px] font-semibold break-all text-green-ink">
        {value}
      </code>
      <CopyButton value={value} />
    </div>
  );
}
