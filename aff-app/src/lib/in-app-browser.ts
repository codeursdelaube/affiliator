/**
 * Navigateurs intégrés aux applications (ouverts quand on touche un lien dans WhatsApp, Instagram…).
 * Google y refuse souvent la connexion (« disallowed_useragent »), surtout sur iPhone : on propose
 * alors d'ouvrir la page dans Safari ou Chrome. Fonction pure, testée.
 */
export type InAppBrowser = { app: string; ios: boolean };

const APPS: [RegExp, string][] = [
  [/WhatsApp/i, "WhatsApp"],
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB|FBIOS/, "Facebook"],
  [/musical_ly|BytedanceWebview|TikTok/i, "TikTok"],
  [/Snapchat/i, "Snapchat"],
  [/Telegram/i, "Telegram"],
  [/\bLine\//, "Line"],
];

export function detectInAppBrowser(ua: string): InAppBrowser | null {
  const ios = /iPhone|iPad|iPod/.test(ua);
  for (const [re, app] of APPS) if (re.test(ua)) return { app, ios };
  // WebView iOS générique : WebKit mobile sans « Safari/ » ni navigateur connu (CriOS, FxiOS, EdgiOS).
  if (ios && /AppleWebKit/.test(ua) && !/Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) {
    return { app: "", ios };
  }
  // WebView Android : marqueur « ; wv) ».
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return { app: "", ios: false };
  return null;
}
