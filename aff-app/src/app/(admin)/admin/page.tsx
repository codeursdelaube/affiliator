import type { Metadata } from "next";
import { requireRole } from "@/server/auth";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Administration" };

/** Vue d'ensemble — chiffres clés (complétée en phase 8). */
export default async function AdminHomePage() {
  await requireRole("ADMIN");
  const [profiles, shops, products] = await Promise.all([
    db.profile.count(),
    db.shop.count(),
    db.product.count(),
  ]);
  const stats = [
    { label: "Utilisateurs", value: profiles },
    { label: "Boutiques", value: shops },
    { label: "Produits", value: products },
  ];
  return (
    <div className="flex flex-col gap-5">
      <h1 className="m-0 text-[26px] font-extrabold md:text-[30px]">Vue d&apos;ensemble</h1>
      <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-3">
        {stats.map((s) => (
          <li key={s.label} className="flex flex-col gap-1 rounded-[20px] border border-line bg-surface p-5">
            <span className="text-[13px] text-muted">{s.label}</span>
            <strong className="text-[26px] tabular-nums">{s.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
