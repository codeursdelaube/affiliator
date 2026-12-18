/**
 * Numéros de téléphone : pays pris en charge et normalisation au format E.164 (+22890123456).
 * Un compte = un numéro unique, toujours stocké en E.164.
 */

export type Country = {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  dial: string; // indicatif sans « + »
  digits: number; // longueur du numéro national
  example: string; // gabarit affiché dans le champ
};

/** Pays de la zone FCFA. TODO : confirmer avec la couverture SasPay. */
export const COUNTRIES: Country[] = [
  { code: "TG", name: "Togo", dial: "228", digits: 8, example: "90 12 34 56" },
  { code: "BJ", name: "Bénin", dial: "229", digits: 10, example: "01 90 12 34 56" },
  { code: "BF", name: "Burkina Faso", dial: "226", digits: 8, example: "70 12 34 56" },
  { code: "CI", name: "Côte d'Ivoire", dial: "225", digits: 10, example: "07 12 34 56 78" },
  { code: "ML", name: "Mali", dial: "223", digits: 8, example: "70 12 34 56" },
  { code: "NE", name: "Niger", dial: "227", digits: 8, example: "90 12 34 56" },
  { code: "SN", name: "Sénégal", dial: "221", digits: 9, example: "77 123 45 67" },
];

/** Pays présélectionné. TODO : pays de lancement à confirmer (déduit du domaine affiliator-tg.com). */
export const DEFAULT_COUNTRY = "TG";

export function findCountry(code: string): Country | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

/**
 * Construit le numéro E.164 à partir du pays choisi et de la saisie (espaces, tirets, points tolérés ;
 * l'indicatif tapé en tête est accepté). Retourne null si la longueur ne correspond pas au pays.
 */
export function toE164(countryCode: string, input: string): string | null {
  const country = findCountry(countryCode);
  if (!country) return null;
  let digits = input.replace(/[\s.\-()]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.length === country.dial.length + country.digits && digits.startsWith(country.dial)) {
    digits = digits.slice(country.dial.length);
  }
  if (digits.length !== country.digits) return null;
  return `+${country.dial}${digits}`;
}

/** Vérifie qu'une chaîne est un numéro E.164 d'un pays pris en charge. */
export function isSupportedE164(phone: string): boolean {
  const country = COUNTRIES.find((c) => phone.startsWith(`+${c.dial}`));
  return !!country && toE164(country.code, phone) === phone;
}

/** +22890123456 → « +228 90 12 34 56 » (groupes de 2 chiffres en partant de la fin). */
export function formatPhone(phone: string): string {
  const country = COUNTRIES.find((c) => phone.startsWith(`+${c.dial}`));
  if (!country) return phone;
  const national = phone.slice(country.dial.length + 1);
  const groups: string[] = [];
  for (let end = national.length; end > 0; end -= 2)
    groups.unshift(national.slice(Math.max(0, end - 2), end));
  return `+${country.dial} ${groups.join(" ")}`;
}

/** Masque un numéro pour l'affichage (« +228 •• •• 34 56 »). */
export function maskPhone(phone: string): string {
  const formatted = formatPhone(phone);
  const parts = formatted.split(" ");
  return parts.map((p, i) => (i === 0 || i >= parts.length - 2 ? p : "••")).join(" ");
}

/** +22890123456 → { country: "TG", national: "90123456" } (pour préremplir PhoneInput). */
export function splitE164(phone: string | null | undefined): { country: string; national: string } {
  const country = phone ? COUNTRIES.find((c) => phone.startsWith(`+${c.dial}`)) : undefined;
  if (!phone || !country) return { country: DEFAULT_COUNTRY, national: "" };
  return { country: country.code, national: phone.slice(country.dial.length + 1) };
}

/** Retourne le pays correspondant à un numéro E.164 (ou DEFAULT_COUNTRY si absent). */
export function countryOfPhone(phone: string | null | undefined): Country {
  const matched = phone ? COUNTRIES.find((c) => phone.startsWith(`+${c.dial}`)) : undefined;
  return matched ?? findCountry(DEFAULT_COUNTRY)!;
}
