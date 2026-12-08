import { ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Encadrés : money (jaune, argent), info (vert doux), danger (rouge). */
const TONES = {
  money: { box: "bg-gold-soft text-[#4a3700]", icon: "text-gold-text", Icon: ShieldCheck },
  info: { box: "bg-wa-soft text-green-ink", icon: "text-green-dark", Icon: ShieldCheck },
  danger: { box: "bg-danger-soft text-danger", icon: "text-danger", Icon: TriangleAlert },
} satisfies Record<string, { box: string; icon: string; Icon: LucideIcon }>;

export function Notice({
  tone = "money",
  children,
  role,
  id,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
  role?: "alert" | "status";
  id?: string;
}) {
  const { box, icon, Icon } = TONES[tone];
  return (
    <div
      id={id}
      role={role}
      className={`flex items-start gap-2.5 rounded-[14px] p-3.5 text-[13px] leading-normal ${box}`}
    >
      <Icon size={20} strokeWidth={2} className={`flex-none ${icon}`} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
