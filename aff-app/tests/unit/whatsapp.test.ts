import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { extractInboundCodes, verifyMetaSignature, whatsappCodeLink } from "@/lib/whatsapp";

const payload = (body: string, from = "22890000021", type = "text") => ({
  object: "whatsapp_business_account",
  entry: [{ changes: [{ field: "messages", value: { messages: [{ from, id: "wamid.1", type, text: { body } }] } }] }],
});

describe("whatsappCodeLink", () => {
  it("lien wa.me vers le numéro d'Affiliator, code prérempli", () => {
    expect(whatsappCodeLink("+22890000000", "012345")).toBe("https://wa.me/22890000000?text=AFFILIATOR%20012345");
  });
});

describe("verifyMetaSignature", () => {
  const body = JSON.stringify(payload("AFFILIATOR 123456"));
  const sig = `sha256=${createHmac("sha256", "secret").update(body).digest("hex")}`;
  it("accepte la bonne signature, refuse le reste", () => {
    expect(verifyMetaSignature(body, sig, "secret")).toBe(true);
    expect(verifyMetaSignature(body, sig, "autre")).toBe(false);
    expect(verifyMetaSignature(`${body} `, sig, "secret")).toBe(false);
    expect(verifyMetaSignature(body, null, "secret")).toBe(false);
    expect(verifyMetaSignature(body, "sha256=zz", "secret")).toBe(false);
  });
});

describe("extractInboundCodes", () => {
  it("lit le code et l'expéditeur en E.164", () => {
    expect(extractInboundCodes(payload("AFFILIATOR 123456"))).toEqual([
      { from: "+22890000021", code: "123456", messageId: "wamid.1" },
    ]);
    expect(extractInboundCodes(payload("bonjour affiliator: 654321 merci"))[0]?.code).toBe("654321");
  });
  it("ignore les messages sans code, non texte ou mal formés", () => {
    expect(extractInboundCodes(payload("bonjour"))).toEqual([]);
    expect(extractInboundCodes(payload("AFFILIATOR 1234567"))).toEqual([]);
    expect(extractInboundCodes(payload("AFFILIATOR 123456", "22890000021", "image"))).toEqual([]);
    expect(extractInboundCodes(payload("AFFILIATOR 123456", "+228abc"))).toEqual([]);
    expect(extractInboundCodes({ entry: [{ changes: [{ value: { statuses: [{}] } }] }] })).toEqual([]);
    expect(extractInboundCodes(null)).toEqual([]);
  });
});
