"use client";

import { Download, MessageCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { whatsappShareUrl } from "@/lib/affiliate";
import { t } from "@/lib/i18n/fr";

const k = t.affiliate.kit;

type Props = {
  text: string;
  title: string;
  price: string; // formaté
  shortLink: string; // sans https:// (affiché sur le visuel)
  images: string[];
  slug: string; // nom des fichiers téléchargés
};

/** Texte prêt à envoyer + copie. */
export function ShareText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 rounded-xl bg-wa-chat p-3">
        <span className="block rounded-xl bg-wa-bubble px-3.5 py-2.5 text-[15px] leading-normal whitespace-pre-line text-text">
          {text}
        </span>
      </p>
      <CopyButton value={text} label={k.copyText} variant="outline" className="self-start" />
    </div>
  );
}

/** Gros bouton vert WhatsApp : ouvre WhatsApp avec le texte (statut, groupe ou contact au choix). */
export function WhatsAppShareButton({ text }: { text: string }) {
  return (
    <a
      href={whatsappShareUrl(text)}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClass("whatsapp", "lg", "w-full")}
    >
      <MessageCircle size={22} strokeWidth={2.2} aria-hidden="true" />
      {k.shareWhatsapp}
    </a>
  );
}

async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) throw new Error(`Téléchargement impossible (${res.status})`);
  return res.blob();
}

function saveBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

/** Photos : partage natif (mobile) avec le texte, sinon téléchargement une par une. */
export function SharePhotos({ images, slug, text }: Pick<Props, "images" | "slug" | "text">) {
  const [busy, setBusy] = useState(false);
  if (images.length === 0) return null;

  async function shareAll() {
    setBusy(true);
    try {
      const files = await Promise.all(
        images.map(async (url, i) => {
          const blob = await fetchBlob(url);
          const ext = blob.type.split("/")[1] ?? "jpg";
          return new File([blob], `${slug}-${i + 1}.${ext}`, { type: blob.type });
        }),
      );
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files, text });
      } else {
        files.forEach((f) => saveBlob(f, f.name));
      }
    } catch (error) {
      // Partage annulé par l'utilisateur : rien à signaler.
      if (!(error instanceof DOMException && error.name === "AbortError")) console.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={shareAll}
      disabled={busy}
      className={buttonClass("outline", "md", "self-start")}
    >
      <Share2 size={18} strokeWidth={2.2} aria-hidden="true" />
      {busy ? k.preparing : k.sharePhotos}
    </button>
  );
}

/** Visuel 9:16 pour le statut WhatsApp : photo, nom, prix en jaune, lien. Dessiné dans le navigateur. */
export function StatusVisual({ title, price, shortLink, images, slug }: Omit<Props, "text">) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const blob = await drawVisual({ title, price, shortLink, image: images[0] });
      saveBlob(blob, `${slug}-statut.png`);
    } catch (error) {
      console.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div
        aria-hidden="true"
        className="flex aspect-[9/16] w-[150px] flex-none flex-col gap-2 overflow-hidden rounded-2xl bg-green-dark p-3 text-white"
      >
        <div
          className="aspect-square w-full rounded-lg bg-photo bg-cover bg-center"
          style={images[0] ? { backgroundImage: `url("${images[0]}")` } : undefined}
        />
        <span className="line-clamp-2 font-display text-[11px] leading-tight font-extrabold">{title}</span>
        <span className="font-display text-base leading-none font-extrabold text-gold-light">{price}</span>
        <span className="mt-auto truncate text-[8px] text-green-pale">{shortLink}</span>
      </div>
      <div className="flex min-w-[180px] flex-1 flex-col gap-2">
        <p className="m-0 text-sm text-text-2">{k.visualHelp}</p>
        <button
          type="button"
          onClick={download}
          disabled={busy}
          className={buttonClass("outline", "md", "self-start")}
        >
          <Download size={18} strokeWidth={2.2} aria-hidden="true" />
          {busy ? k.preparing : k.downloadVisual}
        </button>
      </div>
    </div>
  );
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image indisponible"));
    img.src = url;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1]!.replace(/\s+\S*$/, "")}…`;
    return kept;
  }
  return lines;
}

async function drawVisual(input: { title: string; price: string; shortLink: string; image?: string }) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible");
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const display = `${css.getPropertyValue("--font-bricolage").trim() || "sans-serif"}, sans-serif`;
  const body = `${css.getPropertyValue("--font-inter").trim() || "sans-serif"}, sans-serif`;

  ctx.fillStyle = "#075e54";
  ctx.fillRect(0, 0, W, H);

  // Photo carrée, coins arrondis, recadrée au centre.
  const x = 90;
  const y = 200;
  const size = W - 180;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 48);
  ctx.clip();
  ctx.fillStyle = "#dde7df";
  ctx.fillRect(x, y, size, size);
  if (input.image) {
    try {
      const img = await loadImage(input.image);
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, x + (size - w) / 2, y + (size - h) / 2, w, h);
    } catch {
      /* photo indisponible : fond neutre */
    }
  }
  ctx.restore();

  let cursor = y + size + 110;
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 72px ${display}`;
  for (const line of wrap(ctx, input.title, W - 180, 2)) {
    ctx.fillText(line, 90, cursor);
    cursor += 86;
  }
  cursor += 40;
  ctx.fillStyle = "#f2ce5c";
  ctx.font = `800 120px ${display}`;
  ctx.fillText(input.price, 90, cursor);

  ctx.fillStyle = "#d5ede7";
  ctx.font = `600 40px ${body}`;
  ctx.fillText("Commande ici :", 90, H - 200);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 46px ${body}`;
  ctx.fillText(input.shortLink, 90, H - 135);

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export impossible"))), "image/png"),
  );
}
