import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * Boutons (DESIGN.md §6).
 * primary = vert foncé · whatsapp = tout ce qui ouvre WhatsApp · money = argent de l'affilié ·
 * outline · ghost · danger-outline. Tailles : sm 36px, md 46px, lg 56px.
 */
export type ButtonVariant = "primary" | "whatsapp" | "money" | "ink" | "outline" | "ghost" | "danger-outline";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-green-dark text-white hover:bg-green-darker",
  whatsapp: "bg-wa text-green-ink hover:brightness-95",
  money: "bg-gold text-gold-deep hover:brightness-95",
  ink: "bg-green-ink text-white hover:bg-green-darker",
  outline: "border-[1.5px] border-line-strong bg-surface text-text hover:bg-bg",
  ghost: "text-text hover:bg-bg",
  "danger-outline": "border-[1.5px] border-danger/40 bg-surface text-danger hover:bg-danger-soft",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-sm rounded-[10px]",
  md: "min-h-[46px] px-[18px] text-[15px] rounded-xl",
  lg: "min-h-14 px-6 text-[17px] font-bold rounded-[14px]",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = "") {
  return [
    "inline-flex items-center justify-center gap-2.5 font-semibold no-underline transition-[colors,transform] duration-100 active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    extra,
  ].join(" ");
}

type Common = { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant, size, className = "", ...props }: Common & ComponentProps<"button">) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className = "",
  ...props
}: Common & ComponentProps<typeof Link>) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
