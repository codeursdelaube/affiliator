"use client";

import Link from "next/link";
import { Check, MessageCircle, ShoppingBag, type LucideIcon } from "lucide-react";
import { useActionState, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { t } from "@/lib/i18n/fr";
import { canWithdrawByAge } from "@/lib/profile-rules";
import { completeProfileAction, type WelcomeState } from "./actions";

export function WelcomeForm({
  defaultRole,
  defaultName,
  defaultCity,
  defaultPhone,
}: {
  defaultRole?: "SHOP" | "AFFILIATE";
  defaultName: string;
  defaultCity: string;
  defaultPhone: { country: string; national: string };
}) {
  const [state, action, pending] = useActionState<WelcomeState, FormData>(completeProfileAction, {
    status: "idle",
  });
  const [roles, setRoles] = useState<Set<string>>(() => new Set(defaultRole ? [defaultRole] : []));
  const [birth, setBirth] = useState("");
  const isAffiliate = roles.has("AFFILIATE");
  const under18 = isAffiliate && birth !== "" && !canWithdrawByAge(new Date(`${birth}T00:00:00Z`));
  const err = state.errors ?? {};

  function toggle(role: string) {
    setRoles((prev) => {
      const next = new Set(prev);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  }

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <fieldset
        className="m-0 flex flex-col gap-3 border-0 p-0"
        aria-describedby={err.roles ? "roles-error" : undefined}
      >
        <legend className="sr-only">Ce que tu veux faire</legend>
        <RoleCard
          value="SHOP"
          checked={roles.has("SHOP")}
          onToggle={toggle}
          icon={ShoppingBag}
          title={t.welcome.shopTitle}
          text={t.welcome.shopText}
          tone="green"
        />
        <RoleCard
          value="AFFILIATE"
          checked={isAffiliate}
          onToggle={toggle}
          icon={MessageCircle}
          title={t.welcome.affiliateTitle}
          text={t.welcome.affiliateText}
          tone="gold"
        />
        {err.roles ? <FieldError id="roles-error">{err.roles}</FieldError> : null}
      </fieldset>

      <Field label={t.welcome.nameLabel} htmlFor="fullName" error={err.fullName}>
        <input
          id="fullName"
          name="fullName"
          required
          autoComplete="name"
          defaultValue={defaultName}
          placeholder={t.welcome.namePlaceholder}
          aria-invalid={!!err.fullName || undefined}
          aria-describedby={err.fullName ? "fullName-error" : undefined}
          className="field"
        />
      </Field>

      <Field label={t.welcome.phoneLabel} htmlFor="phone" error={err.phone} help={t.welcome.phoneHelp}>
        <PhoneInput
          id="phone"
          countryLabel={t.auth.countryLabel}
          defaultCountry={defaultPhone.country}
          defaultValue={defaultPhone.national}
          invalid={!!err.phone}
          describedBy={err.phone ? "phone-error" : "phone-help"}
        />
      </Field>

      <Field label={t.welcome.cityLabel} htmlFor="city" error={err.city}>
        <input
          id="city"
          name="city"
          autoComplete="address-level2"
          defaultValue={defaultCity}
          placeholder={t.welcome.cityPlaceholder}
          className="field"
        />
      </Field>

      {isAffiliate ? (
        <Field
          label={t.welcome.birthLabel}
          htmlFor="birthDate"
          error={err.birthDate}
          help={t.welcome.birthHelp}
        >
          <input
            id="birthDate"
            name="birthDate"
            type="date"
            required
            value={birth}
            onChange={(e) => setBirth(e.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            aria-invalid={!!err.birthDate || undefined}
            aria-describedby={err.birthDate ? "birthDate-error" : "birthDate-help"}
            className="field"
          />
        </Field>
      ) : null}
      {under18 ? <Notice tone="money">{t.welcome.under18}</Notice> : null}

      <div className="flex flex-col gap-1.5">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px] leading-normal">
          <input
            type="checkbox"
            name="charter"
            className="checkbox mt-0.5 checkbox-primary"
            aria-invalid={!!err.charter || undefined}
            aria-describedby={err.charter ? "charter-error" : undefined}
          />
          <span>
            {t.welcome.charterLabelBefore}
            <Link href="/charte" target="_blank">
              {t.welcome.charterLabelLink}
            </Link>
            {t.welcome.charterLabelAfter}
          </span>
        </label>
        {err.charter ? <FieldError id="charter-error">{err.charter}</FieldError> : null}
      </div>

      {err.form ? <FieldError id="form-error">{err.form}</FieldError> : null}

      <button type="submit" disabled={pending} className={buttonClass("primary", "lg", "w-full")}>
        {pending ? t.welcome.submitting : t.welcome.submit}
      </button>
    </form>
  );
}

function RoleCard(props: {
  value: string;
  checked: boolean;
  onToggle: (v: string) => void;
  icon: LucideIcon;
  title: string;
  text: string;
  tone: "green" | "gold";
}) {
  const Icon = props.icon;
  const on = props.checked;
  const palette =
    props.tone === "green"
      ? {
          box: on ? "border-green-dark bg-wa-tint" : "border-line bg-surface",
          icon: "bg-green-dark text-white",
        }
      : { box: on ? "border-gold bg-gold-tint" : "border-line bg-surface", icon: "bg-gold text-gold-deep" };
  return (
    <label
      className={`flex cursor-pointer items-center gap-4 rounded-[20px] border-2 p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-green-dark ${palette.box}`}
    >
      <input
        type="checkbox"
        name="roles"
        value={props.value}
        checked={on}
        onChange={() => props.onToggle(props.value)}
        className="sr-only"
      />
      <span className={`flex size-12 flex-none items-center justify-center rounded-[14px] ${palette.icon}`}>
        <Icon size={22} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="flex-1">
        <strong className="block font-display text-lg font-extrabold">{props.title}</strong>
        <span className="text-sm text-text-2">{props.text}</span>
      </span>
      <span
        className={`flex size-7 flex-none items-center justify-center rounded-full border-[1.5px] ${on ? "border-green-dark bg-green-dark text-white" : "border-line-strong bg-surface"}`}
        aria-hidden="true"
      >
        {on ? <Check size={16} strokeWidth={2.6} /> : null}
      </span>
    </label>
  );
}

function Field({
  label,
  htmlFor,
  error,
  help,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {help && !error ? (
        <p id={`${htmlFor}-help`} className="m-0 text-[13px] text-muted">
          {help}
        </p>
      ) : null}
      {error ? <FieldError id={`${htmlFor}-error`}>{error}</FieldError> : null}
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} role="alert" className="m-0 text-sm font-medium text-danger">
      {children}
    </p>
  );
}
