import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { extractInboundCodes, verifyMetaSignature } from "@/lib/whatsapp";
import { confirmWhatsappCode } from "@/server/phone-verification";
import { replyWhatsapp } from "@/server/whatsapp";

/**
 * Webhook WhatsApp (API Cloud de Meta) : vérification du numéro de retrait.
 * GET : abonnement (hub.verify_token comparé à WHATSAPP_VERIFY_TOKEN, renvoie hub.challenge).
 * POST : corps brut → signature X-Hub-Signature-256 (clé secrète de l'app) → codes « AFFILIATOR 123456 ».
 * Toujours 200 une fois la signature valide (Meta relance sinon) ; le code n'est valable que si
 * l'expéditeur est exactement le numéro de retrait du compte qui l'a demandé.
 */
export async function GET(request: Request) {
  const token = env().WHATSAPP_VERIFY_TOKEN;
  const url = new URL(request.url);
  const given = url.searchParams.get("hub.verify_token") ?? "";
  const ok =
    !!token &&
    url.searchParams.get("hub.mode") === "subscribe" &&
    given.length === token.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(token));
  if (!ok) return new NextResponse("Forbidden", { status: 403 });
  return new NextResponse(url.searchParams.get("hub.challenge") ?? "", {
    status: 200,
    headers: { "content-type": "text/plain" },
  });
}

export async function POST(request: Request) {
  const secret = env().WHATSAPP_APP_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const rawBody = await request.text();
  if (rawBody.length > 200_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  if (!verifyMetaSignature(rawBody, request.headers.get("x-hub-signature-256"), secret)) {
    return NextResponse.json({ error: "bad_signature" }, { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  for (const { from, code } of extractInboundCodes(payload).slice(0, 10)) {
    try {
      const verified = await confirmWhatsappCode(from, code);
      await replyWhatsapp(
        from,
        verified
          ? "Affiliator : ton numéro de retrait est vérifié. Tu peux retirer tes gains depuis l'application."
          : "Affiliator : ce code est invalide ou expiré, ou ce numéro n'est pas ton numéro de retrait. Demande un nouveau code dans l'application.",
      );
    } catch (error) {
      console.error("webhook whatsapp", error);
    }
  }
  return NextResponse.json({ ok: true });
}
