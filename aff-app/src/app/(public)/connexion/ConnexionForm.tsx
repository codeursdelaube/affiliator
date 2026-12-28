"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { CopyButton } from "@/components/ui/CopyButton";
import { Notice } from "@/components/ui/Notice";
import { detectInAppBrowser, type InAppBrowser } from "@/lib/in-app-browser";
import { buttonClass } from "@/components/ui/Button";
import { t } from "@/lib/i18n/fr";
import {
  googleSignInAction,
  sendEmailCodeAction,
  type SendCodeState,
  verifyEmailCodeAction,
  type VerifyCodeState,
} from "./actions";

const RESEND_DELAY = 60;

export function ConnexionForm({ next, role, error }: { next?: string; role?: string; error?: string }) {
  const [sendState, sendAction, sending] = useActionState<SendCodeState, FormData>(sendEmailCodeAction, {
    status: "idle",
  });
  const [verifyState, verifyAction, verifying] = useActionState<VerifyCodeState, FormData>(
    verifyEmailCodeAction,
    { status: "idle" },
  );
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState("");
  const sent = sendState.status === "sent" && !editing ? sendState : null;
  const remaining = useCountdown(sent?.sentAt);
  const inApp = useInAppBrowser();

  const intent = (
    <>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {role ? <input type="hidden" name="role" value={role} /> : null}
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      ) : null}

      {inApp ? (
        <Notice tone="info" role="status">
          <span className="flex flex-col gap-2.5">
            {t.auth.inApp(inApp.app, inApp.ios)}
            <CopyButton value={inApp.url} label={t.auth.copyLink} variant="outline" className="self-start" />
          </span>
        </Notice>
      ) : null}

      <form action={googleSignInAction}>
        {intent}
        <GoogleButton />
      </form>

      <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        {t.auth.or}
        <span className="h-px flex-1 bg-line" />
      </div>

      {!sent ? (
        <form action={sendAction} className="flex flex-col gap-3" onSubmit={() => setEditing(false)}>
          {intent}
          <label htmlFor="email" className="text-sm font-semibold">
            {t.auth.emailLabel}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.auth.emailPlaceholder}
            aria-invalid={sendState.status === "error" || undefined}
            aria-describedby={sendState.status === "error" ? "send-error" : undefined}
            className="field"
          />
          {sendState.status === "error" ? (
            <p id="send-error" role="alert" className="m-0 text-sm font-medium text-danger">
              {sendState.message}
            </p>
          ) : null}
          <button type="submit" disabled={sending} className={buttonClass("primary", "lg", "w-full")}>
            {sending ? t.auth.sending : t.auth.sendCode}
          </button>
        </form>
      ) : (
        <form
          action={verifyAction}
          className="flex flex-col gap-4 rounded-[18px] border border-line bg-surface p-5"
        >
          {intent}
          <input type="hidden" name="email" value={sent.email} />
          <div className="flex flex-col gap-1.5">
            <p className="m-0 text-sm text-text-2">
              {t.auth.codeSentTo} <strong className="break-all text-text">{sent.email}</strong>
            </p>
            <p className="m-0 text-[13px] text-muted">{t.auth.codeHelp}</p>
            <p className="m-0 text-[13px] text-muted">{t.auth.codeMissing}</p>
          </div>
          <label htmlFor="code" className="text-sm font-semibold">
            {t.auth.codeLabel}
          </label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={12}
            required
            autoFocus
            aria-invalid={verifyState.status === "error" || undefined}
            aria-describedby={verifyState.status === "error" ? "verify-error" : undefined}
            className="field text-center text-2xl font-bold tracking-[0.4em]"
          />
          {verifyState.status === "error" ? (
            <p id="verify-error" role="alert" className="m-0 text-sm font-medium text-danger">
              {verifyState.message}
            </p>
          ) : null}
          <button type="submit" disabled={verifying} className={buttonClass("primary", "lg", "w-full")}>
            {verifying ? t.auth.verifying : t.auth.verify}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-11 font-semibold text-green-dark underline-offset-4 hover:underline"
            >
              {t.auth.changeEmail}
            </button>
            {remaining > 0 ? (
              <span className="text-muted" aria-live="polite">
                {t.auth.resendIn} {remaining} {t.auth.seconds}
              </span>
            ) : (
              <button
                type="button"
                disabled={sending}
                className="min-h-11 font-semibold text-green-dark underline-offset-4 hover:underline"
                onClick={() => {
                  const data = new FormData();
                  data.set("email", sent.email);
                  if (next) data.set("next", next);
                  if (role) data.set("role", role);
                  sendAction(data);
                }}
              >
                {t.auth.resend}
              </button>
            )}
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3.5 text-[13px] leading-normal text-muted">
        <Notice tone="money">{t.auth.phoneNotice}</Notice>
        <p className="m-0">
          {t.auth.legalBefore}
          <Link href="/charte">{t.auth.legalCharter}</Link>
          {t.auth.legalAnd}
          <Link href="/conditions">{t.auth.legalTerms}</Link>.
        </p>
      </div>
    </div>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass("outline", "lg", "w-full gap-3")}>
      <GoogleMark />
      {pending ? t.auth.googleRedirecting : t.auth.google}
    </button>
  );
}

/** Logo « G » de Google (requis par les règles de marque des boutons de connexion Google). */
function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

/** Navigateur intégré (WhatsApp, Instagram…) détecté après le montage : le rendu serveur reste neutre. */
function useInAppBrowser(): (InAppBrowser & { url: string }) | null {
  const [state, setState] = useState<(InAppBrowser & { url: string }) | null>(null);
  useEffect(() => {
    const found = detectInAppBrowser(navigator.userAgent);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique du navigateur après hydratation
    if (found) setState({ ...found, url: window.location.href });
  }, []);
  return state;
}

function useCountdown(since: number | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [since]);
  if (!since) return 0;
  return Math.min(RESEND_DELAY, Math.max(0, RESEND_DELAY - Math.floor((now - since) / 1000)));
}
