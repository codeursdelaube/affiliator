"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { OtpInput } from "@/components/ui/OtpInput";
import { Notice } from "@/components/ui/Notice";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { buttonClass } from "@/components/ui/Button";
import { t } from "@/lib/i18n/fr";
import { COUNTRIES, DEFAULT_COUNTRY, formatPhone } from "@/lib/phone";
import { sendCodeAction, type SendCodeState, verifyCodeAction, type VerifyCodeState } from "./actions";

const RESEND_DELAY = 60;

export function ConnexionForm({
  next,
  role,
  suspended,
}: {
  next?: string;
  role?: string;
  suspended?: boolean;
}) {
  const [sendState, sendAction, sending] = useActionState<SendCodeState, FormData>(sendCodeAction, {
    status: "idle",
  });
  const [verifyState, verifyAction, verifying] = useActionState<VerifyCodeState, FormData>(verifyCodeAction, {
    status: "idle",
  });
  const [editing, setEditing] = useState(false);
  const codeForm = useRef<HTMLFormElement>(null);

  const sent = sendState.status === "sent" && !editing ? sendState : null;
  const remaining = useCountdown(sent?.sentAt);

  return (
    <div className="flex flex-col gap-7">
      {suspended ? (
        <Notice tone="danger" role="alert">
          {t.auth.suspended}
        </Notice>
      ) : null}

      {!sent ? (
        <form action={sendAction} className="flex flex-col gap-4" onSubmit={() => setEditing(false)}>
          <label htmlFor="tel" className="text-sm font-semibold">
            {t.auth.phoneLabel}
          </label>
          <PhoneInput
            id="tel"
            countryLabel={t.auth.countryLabel}
            invalid={sendState.status === "error"}
            describedBy={sendState.status === "error" ? "send-error" : undefined}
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
      ) : null}

      <div className="flex flex-col gap-3.5 rounded-[18px] border border-line bg-surface p-5">
        {!sent ? (
          <>
            <span className="text-sm font-semibold text-text-2">{t.auth.nextStep}</span>
            <div className="grid grid-cols-6 gap-2" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} className="h-12 rounded-xl border-[1.5px] border-line-strong bg-bg" />
              ))}
            </div>
          </>
        ) : (
          <form ref={codeForm} action={verifyAction} className="flex flex-col gap-4">
            <p className="m-0 text-sm text-text-2">
              {t.auth.codeSentTo} <strong className="text-text">{formatPhone(sent.phone)}</strong>
            </p>
            <input type="hidden" name="phone" value={sent.phone} />
            {next ? <input type="hidden" name="next" value={next} /> : null}
            {role ? <input type="hidden" name="role" value={role} /> : null}
            <OtpInput
              name="code"
              label={t.auth.codeLabel}
              invalid={verifyState.status === "error"}
              describedBy={verifyState.status === "error" ? "verify-error" : undefined}
              onComplete={() => codeForm.current?.requestSubmit()}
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
                {t.auth.changeNumber}
              </button>
              <ResendButton remaining={remaining} phone={sent.phone} action={sendAction} pending={sending} />
            </div>
          </form>
        )}
      </div>

      <div className="flex flex-col gap-3.5 text-[13px] leading-normal text-muted">
        <Notice tone="money">{t.auth.payoutNotice}</Notice>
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

function ResendButton({
  remaining,
  phone,
  action,
  pending,
}: {
  remaining: number;
  phone: string;
  action: (data: FormData) => void;
  pending: boolean;
}) {
  if (remaining > 0) {
    return (
      <span className="text-muted" aria-live="polite">
        {t.auth.resendIn} {remaining} {t.auth.seconds}
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      className="min-h-11 font-semibold text-green-dark underline-offset-4 hover:underline"
      onClick={() => {
        // Renvoi : on repasse le numéro complet (pays déduit de l'indicatif).
        const data = new FormData();
        const match = phone.match(/^\+(\d{3})(\d+)$/);
        data.set("country", countryFromDial(match?.[1] ?? ""));
        data.set("phone", phone);
        action(data);
      }}
    >
      {t.auth.resend}
    </button>
  );
}

function countryFromDial(dial: string): string {
  return COUNTRIES.find((c) => c.dial === dial)?.code ?? DEFAULT_COUNTRY;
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
