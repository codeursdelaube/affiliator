import "server-only";
import { env } from "@/lib/env";

/** Version de l'API Graph de Meta (à relever quand Meta la retire, environ deux ans après sa sortie). */
const GRAPH_VERSION = "v23.0";

/** Vérification par WhatsApp disponible : numéro d'Affiliator + secrets du webhook renseignés. */
export function isWhatsappConfigured(): boolean {
  const e = env();
  return !!(e.WHATSAPP_BUSINESS_NUMBER && e.WHATSAPP_APP_SECRET && e.WHATSAPP_VERIFY_TOKEN);
}

/**
 * Réponse texte à un utilisateur qui vient d'écrire (fenêtre de service de 24 h ouverte par son message).
 * Facultatif et sans conséquence : une erreur est seulement journalisée.
 */
export async function replyWhatsapp(toE164: string, body: string): Promise<void> {
  const { WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: phoneId } = env();
  if (!token || !phoneId) return;
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneId}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toE164.replace(/^\+/, ""),
        type: "text",
        text: { body },
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!res.ok) console.error("replyWhatsapp", res.status, (await res.text().catch(() => "")).slice(0, 200));
  } catch (error) {
    console.error("replyWhatsapp", error);
  }
}
