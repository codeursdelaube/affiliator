/**
 * Règles de profil, pures et testées : âge, code promo, redirections sûres, espace d'accueil.
 */
import { differenceInYears } from "date-fns";
import { MIN_PAYOUT_AGE } from "@/config/settings";

export type AppRole = "SHOP" | "AFFILIATE" | "ADMIN";

export function ageOn(birthDate: Date, today = new Date()): number {
  return differenceInYears(today, birthDate);
}

export function canWithdrawByAge(birthDate: Date | null | undefined, today = new Date()): boolean {
  return !!birthDate && ageOn(birthDate, today) >= MIN_PAYOUT_AGE;
}

/** Base du code promo personnel : prénom sans accents, en majuscules, 3 à 8 lettres (ex. KOFFI). */
export function promoCodeBase(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  const letters = first
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  if (letters.length >= 3) return letters.slice(0, 8);
  return (letters + "AFF").slice(0, 3);
}

/** Candidats successifs : KOFFI10, puis KOFFI + 2 chiffres aléatoires. */
export function promoCodeCandidate(base: string, attempt: number, random = Math.random): string {
  if (attempt === 0) return `${base}10`;
  const n = 11 + Math.floor(random() * 89); // 11 à 99
  return `${base}${n}`;
}

/** Espace d'arrivée après connexion, selon les rôles (boutique prioritaire, puis affilié, puis admin). */
export function homeForRoles(roles: readonly AppRole[]): string {
  if (roles.includes("SHOP")) return "/boutique";
  if (roles.includes("AFFILIATE")) return "/affilie";
  if (roles.includes("ADMIN")) return "/admin";
  return "/bienvenue";
}

const ALLOWED_NEXT = /^\/(boutique|affilie|admin|bienvenue)(\/[\w\-/]*)?(\?[\w=&%-]*)?$/;

/** N'accepte qu'un chemin interne connu : empêche les redirections ouvertes (?next=https://…). */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return ALLOWED_NEXT.test(next) ? next : null;
}

/** Profil complet = nom et numéro WhatsApp renseignés, au moins un rôle, charte acceptée. */
export function isProfileComplete(p: {
  fullName: string;
  phone: string | null;
  roles: readonly AppRole[];
  charterAcceptedAt: Date | null;
}): boolean {
  return p.fullName.trim().length > 0 && !!p.phone && p.roles.length > 0 && p.charterAcceptedAt !== null;
}
