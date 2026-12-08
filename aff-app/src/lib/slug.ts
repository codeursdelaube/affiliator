/**
 * Adresse publique d'une boutique : /b/[slug]. Minuscules, sans accents, tirets, 3 à 40 caractères.
 */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " et ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug.length >= 3 ? slug : `boutique-${slug || "x"}`.replace(/-x$/, "");
}

/** Candidats successifs en cas de doublon : akwaba-style, puis akwaba-style-2, -3… */
export function slugCandidate(base: string, attempt: number): string {
  if (attempt === 0) return base;
  const suffix = `-${attempt + 1}`;
  return `${base.slice(0, 40 - suffix.length)}${suffix}`;
}

/** Slugs réservés (routes ou termes trompeurs). */
export const RESERVED_SLUGS = new Set(["admin", "affiliator", "support", "aide", "nouveau", "api"]);
