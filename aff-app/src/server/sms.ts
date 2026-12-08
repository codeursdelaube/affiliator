import "server-only";
import { env } from "@/lib/env";

/**
 * SMS transactionnels via Brevo : POST https://api.brevo.com/v3/transactionalSMS/send,
 * en-tête `api-key`, destinataire avec indicatif pays SANS « + » (doc Brevo « Send transactional SMS »).
 * Sans clé en développement : le message est écrit dans les logs du serveur (jamais en production).
 */
export class SmsUnavailableError extends Error {
  constructor(message = "Envoi de SMS indisponible") {
    super(message);
    this.name = "SmsUnavailableError";
  }
}

export async function sendSms(phoneE164: string, content: string, tag = "verification"): Promise<void> {
  const { BREVO_API_KEY, BREVO_SMS_SENDER, NODE_ENV } = env();
  if (!BREVO_API_KEY) {
    if (NODE_ENV === "production") throw new SmsUnavailableError("BREVO_API_KEY absente");
    console.info(`[SMS dev] ${phoneE164} : ${content}`);
    return;
  }
  let response: Response;
  try {
    response = await fetch("https://api.brevo.com/v3/transactionalSMS/send", {
      method: "POST",
      headers: { "api-key": BREVO_API_KEY, accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        sender: BREVO_SMS_SENDER,
        recipient: phoneE164.replace(/^\+/, ""),
        content,
        type: "transactional",
        tag,
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (error) {
    throw new SmsUnavailableError(error instanceof Error ? error.message : "Erreur réseau");
  }
  if (response.status !== 201 && !response.ok) {
    const body = await response.text().catch(() => "");
    throw new SmsUnavailableError(`Brevo ${response.status} ${body.slice(0, 200)}`);
  }
}
