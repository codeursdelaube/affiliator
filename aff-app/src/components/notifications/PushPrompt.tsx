"use client";

import { Bell, X } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/Button";

const DISMISS_KEY = "aff_push_prompt_dismissed_at";
const DISMISS_DAYS = 7;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * Bannière discrète pour activer les notifications Web Push (PWA).
 * S'affiche uniquement si le navigateur les supporte, que VAPID est configuré,
 * et que l'utilisateur n'est pas encore abonné ni n'a refusé récemment.
 */
export function PushPrompt() {
  const [visible, setVisible] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    if (Notification.permission === "denied") return;

    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_DAYS * 24 * 3600 * 1000) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/push/subscribe", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { configured?: boolean; publicKey?: string | null };
        if (!data.configured || !data.publicKey || cancelled) return;

        const reg = await navigator.serviceWorker.register("/sw.js");
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          // Synchronise en silence au cas où l'abonnement aurait changé de compte.
          const json = existing.toJSON();
          if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
            fetch("/api/push/subscribe", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
            }).catch(() => undefined);
          }
          return;
        }
        if (!cancelled) {
          setPublicKey(data.publicKey);
          setVisible(true);
        }
      } catch {
        // Silencieux : ne jamais bloquer l'interface.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    if (!publicKey) return;
    setBusy(true);
    setFeedback(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setVisible(false);
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const json = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
      if (!res.ok) {
        setFeedback("Activation impossible pour le moment.");
        return;
      }
      setVisible(false);
    } catch {
      setFeedback("Activation impossible sur ce navigateur.");
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Notifications"
      className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-wa-line bg-wa-tint p-3.5 sm:px-4"
    >
      <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-wa-soft text-green-dark">
        <Bell size={18} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-[1_1_220px]">
        <strong className="block text-sm font-bold text-text">Active les rappels et alertes</strong>
        <span className="block text-xs text-text-2">
          Reçois les nouvelles commandes, les astuces pour vendre plus et les alertes de gains.
        </span>
        {feedback ? <span className="mt-1 block text-xs font-semibold text-danger">{feedback}</span> : null}
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <button type="button" onClick={enable} disabled={busy} className={buttonClass("primary", "sm")}>
          {busy ? "Activation..." : "Activer"}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fermer"
          className="flex size-9 items-center justify-center rounded-xl text-muted hover:bg-surface"
        >
          <X size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
