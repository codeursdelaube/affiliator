import { describe, expect, it } from "vitest";
import { detectInAppBrowser } from "@/lib/in-app-browser";

const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const CHROME_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1";
const IOS_WEBVIEW =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const INSTAGRAM = `${IOS_WEBVIEW} Instagram 350.0.0.0 (iPhone15,2; iOS 18_1; fr_FR)`;
const FACEBOOK = `${IOS_WEBVIEW} [FBAN/FBIOS;FBAV/480.0.0]`;
const WHATSAPP_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-A145F Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 WhatsApp/2.24";
const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

describe("navigateur intégré", () => {
  it("navigateurs normaux : rien à signaler", () => {
    expect(detectInAppBrowser(SAFARI)).toBeNull();
    expect(detectInAppBrowser(CHROME_IOS)).toBeNull();
    expect(detectInAppBrowser(CHROME_ANDROID)).toBeNull();
  });

  it("reconnaît les applications", () => {
    expect(detectInAppBrowser(INSTAGRAM)).toEqual({ app: "Instagram", ios: true });
    expect(detectInAppBrowser(FACEBOOK)).toEqual({ app: "Facebook", ios: true });
    expect(detectInAppBrowser(WHATSAPP_ANDROID)).toEqual({ app: "WhatsApp", ios: false });
  });

  it("WebView sans nom d'application (WhatsApp iPhone n'en met pas toujours)", () => {
    expect(detectInAppBrowser(IOS_WEBVIEW)).toEqual({ app: "", ios: true });
  });
});
