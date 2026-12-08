import { customAlphabet } from "nanoid";

/** Alphabet sans caractères ambigus (pas de 0 O 1 l I). */
export const SAFE_ALPHABET = "23456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const UPPER_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Code du lien affilié /p/[code] : 8 caractères, non devinable (~46 bits). */
export const newLinkCode = customAlphabet(SAFE_ALPHABET, 8);

/** Numéro de commande lisible, ex. CMD-7K2F9Q. */
const orderSuffix = customAlphabet(UPPER_ALPHABET, 6);
export const newOrderNumber = () => `CMD-${orderSuffix()}`;

/** Jeton du lien de confirmation de réception envoyé au client. */
export const newConfirmToken = customAlphabet(SAFE_ALPHABET, 32);
