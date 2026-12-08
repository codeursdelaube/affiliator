import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

const amountFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** 10000 → « 10 000 FCFA ». Les montants sont des entiers (le FCFA n'a pas de centimes). */
export function formatFcfa(amount: number): string {
  // Intl fr-FR utilise une espace fine insécable comme séparateur de milliers.
  return `${amountFormatter.format(amount)} FCFA`;
}

export function formatDate(date: Date | string): string {
  return format(new Date(date), "d MMM yyyy", { locale: fr });
}

export function formatDateTime(date: Date | string): string {
  return format(new Date(date), "d MMM yyyy 'à' HH:mm", { locale: fr });
}

export function formatRelative(date: Date | string): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: fr });
}
