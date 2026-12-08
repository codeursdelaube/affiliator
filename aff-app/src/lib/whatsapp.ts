import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Vérification du numéro par WhatsApp « à l'envers » (règles pures, testées) :
 * l'affilié envoie « AFFILIATOR 123456 » depuis son numéro au numéro WhatsApp d'Affiliator ;
 * Meta transmet le message à /api/webhooks/whatsapp (signé : X-Hub-Signature-256).
 */

export const WHATSAPP_CODE_PREFIX = "AFFILIATOR";

/** « AFFILIATOR 123456 » (casse, « : » ou « - » tolérés) ; exactement 6 chiffres. */
const CODE_PATTERN = /AFFILIATOR\s*[:-]?\s*(\d{6})(?!\d)/i;

/** Texte prérempli du message à envoyer. */
export function whatsappCodeText(code: string): string {
  return `${WHATSAPP_CODE_PREFIX} ${code}`;
}

/** Lien wa.me vers le numéro d'Affiliator, message prérempli. */
export function whatsappCodeLink(businessNumber: string, code: string): string {
  return `https://wa.me/${businessNumber.replace(/^\+/, "")}?text=${encodeURIComponent(whatsappCodeText(code))}`;
}

/** Signature Meta : `sha256=` + HMAC-SHA256(clé secrète de l'app, corps brut) en hexadécimal. */
export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const given = header.slice(7);
  if (!/^[0-9a-f]{64}$/i.test(given)) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(given.toLowerCase(), "hex"));
}

export type InboundCode = { from: string; code: string; messageId: string };

/**
 * Codes trouvés dans un webhook « messages » : expéditeur en E.164 (Meta l'envoie sans « + »),
 * code à 6 chiffres précédé de AFFILIATOR. Les autres messages sont ignorés.
 */
export function extractInboundCodes(payload: unknown): InboundCode[] {
  const out: InboundCode[] = [];
  const entries = (payload as { entry?: unknown })?.entry;
  if (!Array.isArray(entries)) return out;
  for (const entry of entries) {
    const changes = (entry as { changes?: unknown })?.changes;
    if (!Array.isArray(changes)) continue;
    for (const change of changes) {
      const messages = (change as { value?: { messages?: unknown } })?.value?.messages;
      if (!Array.isArray(messages)) continue;
      for (const m of messages as { from?: unknown; id?: unknown; type?: unknown; text?: { body?: unknown } }[]) {
        if (m?.type !== "text" || typeof m.from !== "string" || typeof m.text?.body !== "string") continue;
        if (!/^\d{8,15}$/.test(m.from)) continue;
        const match = m.text.body.match(CODE_PATTERN);
        if (!match) continue;
        out.push({ from: `+${m.from}`, code: match[1], messageId: typeof m.id === "string" ? m.id : "" });
      }
    }
  }
  return out;
}
