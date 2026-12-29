/**
 * Garde anti-contournement pour les titres et descriptions produits :
 * bloque les numéros de téléphone, liens externes, emails et identifiants WhatsApp/Telegram.
 */

export type ContactMatchKind = "phone" | "link" | "email" | "whatsapp" | "handle";

const URL_RE = /(?:https?:\/\/|www\.|wa\.me|t\.me|bit\.ly|tinyurl\.com|instagram\.com|tiktok\.com)/i;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const WHATSAPP_KEYWORD_RE = /\b(?:whats\s*app|wats\s*app|whtsp|telegram|inbox\s*moi|écris[- ]?moi\s*au|appelle[- ]?moi\s*au)\b/i;
const HANDLE_RE = /(?:^|\s)@[a-z0-9._]{3,30}\b/i;
// Détecte une suite d'au moins 8 chiffres même séparés par espaces, points, tirets ou slashes.
const PHONE_RE = /(?:\+?\d[\s.\-()\/]*){8,15}/;

export function findContactInfo(text: string | null | undefined): ContactMatchKind | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (URL_RE.test(trimmed)) return "link";
  if (EMAIL_RE.test(trimmed)) return "email";
  if (WHATSAPP_KEYWORD_RE.test(trimmed)) return "whatsapp";
  if (HANDLE_RE.test(trimmed)) return "handle";
  const phoneMatch = PHONE_RE.exec(trimmed);
  if (phoneMatch) {
    const digitsOnly = phoneMatch[0].replace(/\D/g, "");
    if (digitsOnly.length >= 8 && digitsOnly.length <= 15) return "phone";
  }
  return null;
}

export const CONTACT_BLOCK_MESSAGES: Record<ContactMatchKind, string> = {
  phone: "Retire les numéros de téléphone du texte produit : les commandes passent par Affiliator.",
  link: "Retire les liens externes du texte produit : utilise uniquement la fiche Affiliator.",
  email: "Retire les adresses email du texte produit.",
  whatsapp: "Retire les mentions WhatsApp / Telegram / contact direct du texte produit.",
  handle: "Retire les identifiants @pseudo du texte produit.",
};
