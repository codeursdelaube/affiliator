"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, FormFeedback } from "@/components/ui/Field";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import {
  payoutAction,
  refreshWalletAction,
  sendCodeAction,
  verifyCodeAction,
  whatsappCodeAction,
  type WalletState,
} from "./actions";

const a = t.wallet.affiliate;

/**
 * Vérification du numéro de retrait (facultative) : code envoyé PAR l'affilié sur WhatsApp, ou code
 * reçu par SMS. Sans aucun des deux, le premier retrait est validé par l'équipe.
 */
export function VerifyPhoneForm({ phoneLabel, whatsapp, sms }: { phoneLabel: string; whatsapp: boolean; sms: boolean }) {
  if (!whatsapp && !sms) return <p className="m-0 text-sm text-text-2">{a.verifyReviewOnly(phoneLabel)}</p>;
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-sm text-text-2">{a.verifyText(phoneLabel)}</p>
      {whatsapp ? <WhatsappVerify phoneLabel={phoneLabel} /> : null}
      {sms ? <SmsVerify primary={!whatsapp} /> : null}
    </div>
  );
}

function WhatsappVerify({ phoneLabel }: { phoneLabel: string }) {
  const [state, start, starting] = useActionState<WalletState, FormData>(whatsappCodeAction, { status: "idle" });
  if (state.link) {
    return (
      <div className="flex flex-col gap-3 rounded-[14px] bg-bg p-4">
        <p className="m-0 text-sm">{a.whatsappSteps(phoneLabel)}</p>
        <a
          href={state.link}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass("whatsapp", "md", "self-start font-bold")}
        >
          {a.whatsappOpen}
        </a>
        <form action={refreshWalletAction}>
          <button type="submit" className={buttonClass("ghost", "sm")}>
            {a.whatsappRefresh}
          </button>
        </form>
      </div>
    );
  }
  return (
    <form action={start} className="flex flex-col gap-2">
      <button type="submit" disabled={starting} className={buttonClass("whatsapp", "md", "self-start font-bold")}>
        {a.whatsappButton}
      </button>
      <FormFeedback status={state.status} message={state.message} />
    </form>
  );
}

function SmsVerify({ primary }: { primary: boolean }) {
  const [sent, send, sending] = useActionState<WalletState, FormData>(sendCodeAction, { status: "idle" });
  const [checked, check, checking] = useActionState<WalletState, FormData>(verifyCodeAction, { status: "idle" });
  const codeStep = sent.step === "code" || checked.step === "code";

  return (
    <div className="flex flex-col gap-3">
      {codeStep ? (
        <form action={check} className="flex flex-col gap-3">
          <Field id="code" label={a.code}>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="\d{6}"
              required
              className="field w-44 text-center text-xl font-bold tracking-[0.3em]"
            />
          </Field>
          <FormFeedback status={checked.status === "idle" ? sent.status : checked.status} message={checked.message ?? sent.message} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={checking} className={buttonClass("primary", "md", "font-bold")}>
              {a.verify}
            </button>
          </div>
        </form>
      ) : (
        <FormFeedback status={sent.status} message={sent.message} />
      )}
      <form action={send}>
        <button
          type="submit"
          disabled={sending}
          className={buttonClass(codeStep || !primary ? "ghost" : "primary", codeStep || !primary ? "sm" : "md", "font-bold")}
        >
          {codeStep ? a.resend : a.smsButton}
        </button>
      </form>
    </div>
  );
}

/** Carte « Retirer » : montant (5 000 / 10 000 / Tout), destination, opérateur, bouton jaune. */
export function PayoutForm({
  available,
  minPayout,
  phoneLabel,
  networks,
  defaultNetwork,
  blockedMessage,
}: {
  available: number;
  minPayout: number;
  phoneLabel: string;
  networks: { code: string; label: string }[];
  defaultNetwork: string | null;
  blockedMessage: string | null;
}) {
  const [state, action, pending] = useActionState<WalletState, FormData>(payoutAction, { status: "idle" });
  const [amount, setAmount] = useState(String(available >= minPayout ? available : ""));
  const n = Number(amount.replace(/\D/g, ""));
  const chips = [
    ...[5000, 10000].filter((v) => v >= minPayout && v <= available).map((v) => ({ label: formatFcfa(v), value: v })),
    ...(available >= minPayout ? [{ label: a.all, value: available }] : []),
  ];

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {chips.length ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={a.amount}>
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setAmount(String(c.value))}
              aria-pressed={n === c.value}
              className={`h-[38px] rounded-full px-4 text-sm font-semibold ${
                n === c.value ? "bg-green-dark text-white" : "border-[1.5px] border-line-strong bg-surface"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      ) : null}
      <Field id="amount" label={a.amount} help={a.min(formatFcfa(minPayout))}>
        <div className="relative">
          <input
            id="amount"
            name="amount"
            inputMode="numeric"
            value={amount}
            onChange={(ev) => setAmount(ev.target.value.replace(/[^\d\s]/g, ""))}
            aria-describedby="amount-help"
            className="field pr-16 text-lg font-bold"
          />
          <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-semibold text-muted">
            FCFA
          </span>
        </div>
      </Field>
      <div className="flex items-center justify-between gap-3 rounded-[14px] bg-bg p-3.5">
        <div className="flex flex-col">
          <span className="text-xs text-muted">{a.destination}</span>
          <strong className="tabular-nums">{phoneLabel}</strong>
        </div>
        <Link href="/affilie/profil" className="text-sm font-semibold">
          {a.change}
        </Link>
      </div>
      <Field id="method" label={a.network}>
        <select id="method" name="method" defaultValue={defaultNetwork ?? networks[0]?.code} className="field">
          {networks.map((net) => (
            <option key={net.code} value={net.code}>
              {net.label}
            </option>
          ))}
        </select>
      </Field>
      {blockedMessage ? <p className="m-0 text-sm font-medium text-danger">{blockedMessage}</p> : null}
      <FormFeedback status={state.status} message={state.message} />
      <button
        type="submit"
        disabled={pending || !!blockedMessage || !n}
        className={buttonClass("money", "lg", "sm:self-start")}
      >
        {a.submit(formatFcfa(n || 0))}
      </button>
    </form>
  );
}
