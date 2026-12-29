"use client";

import Link from "next/link";
import { Check, MessageCircle, ShoppingBag, type LucideIcon } from "lucide-react";
import { useActionState, useRef, useState } from "react";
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
  const [roles, setRoles] = useState<string[]>(() => (defaultRole ? [defaultRole] : []));
  const [fullName, setFullName] = useState(defaultName);
  const [country, setCountry] = useState(defaultPhone.country);
  const [phone, setPhone] = useState(defaultPhone.national);
  const [city, setCity] = useState(defaultCity);
  const [birth, setBirth] = useState("");
  const [charter, setCharter] = useState(false);
  const [localRolesError, setLocalRolesError] = useState<string | null>(null);
  const rolesRef = useRef<HTMLFieldSetElement>(null);

  const isAffiliate = roles.includes("AFFILIATE");
  const isShop = roles.includes("SHOP");
  const err = state.errors ?? {};
  const rolesError = localRolesError ?? err.roles;

  function toggle(role: "SHOP" | "AFFILIATE") {
    setLocalRolesError(null);
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (roles.length === 0) {
          e.preventDefault();
          setLocalRolesError(t.welcome.rolesError);
          rolesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }}
      className="flex flex-col gap-6"
      noValidate
    >
      {/* Champs cachés explicites : garantissent l'envoi fiable des rôles sur tous les navigateurs mobiles */}
      {isShop ? <input type="hidden" name="roles" value="SHOP" /> : null}
      {isAffiliate ? <input type="hidden" name="roles" value="AFFILIATE" /> : null}

      <fieldset
        ref={rolesRef}
        className="m-0 flex flex-col gap-3 border-0 p-0"
        aria-describedby={rolesError ? "roles-error" : undefined}
      >
        <legend className="sr-only">Ce que tu veux faire</legend>
        <RoleCard
          checked={isShop}
          onToggle={() => toggle("SHOP")}
          icon={ShoppingBag}
          title={t.welcome.shopTitle}
          text={t.welcome.shopText}
          tone="green"
        />
        <RoleCard
          checked={isAffiliate}
          onToggle={() => toggle("AFFILIATE")}
          icon={MessageCircle}
          title={t.welcome.affiliateTitle}
          text={t.welcome.affiliateText}
          tone="gold"
        />
        {rolesError ? <FieldError id="roles-error">{rolesError}</FieldError> : null}
      </fieldset>

      <Field label={t.welcome.nameLabel} htmlFor="fullName" error={err.fullName}>
        <input
          id="fullName"
          name="fullName"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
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
          country={country}
          onCountryChange={setCountry}
          value={phone}
          onChange={setPhone}
          invalid={!!err.phone}
          describedBy={err.phone ? "phone-error" : "phone-help"}
        />
      </Field>

      <Field label={t.welcome.cityLabel} htmlFor="city" error={err.city}>
        <input
          id="city"
          name="city"
          autoComplete="address-level2"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder={t.welcome.cityPlaceholder}
          className="field"
        />
      </Field>

      <Field
        label={t.welcome.birthLabel}
        htmlFor="birthDate"
        error={err.birthDate}
        help="Il faut avoir au moins 18 ans pour utiliser Affiliator (boutique ou affilié)."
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
      {birth !== "" && !canWithdrawByAge(new Date(`${birth}T00:00:00Z`)) ? (
        <Notice tone="danger">
          L&apos;inscription est réservée aux personnes majeures (18 ans minimum), pour les boutiques comme pour les affiliés.
        </Notice>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px] leading-normal">
          <input
            type="checkbox"
            name="charter"
            checked={charter}
            onChange={(e) => setCharter(e.target.checked)}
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
  checked: boolean;
  onToggle: () => void;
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
          box: on ? "border-green-dark bg-wa-tint" : "border-line bg-surface hover:border-line-strong",
          icon: "bg-green-dark text-white",
        }
      : {
          box: on ? "border-gold bg-gold-tint" : "border-line bg-surface hover:border-line-strong",
          icon: "bg-gold text-gold-deep",
        };
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={props.onToggle}
      className={`flex w-full cursor-pointer items-center gap-4 rounded-[20px] border-2 p-4 text-left transition-colors active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-dark ${palette.box}`}
    >
      <span className={`flex size-12 flex-none items-center justify-center rounded-[14px] ${palette.icon}`}>
        <Icon size={22} strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="flex-1">
        <strong className="block font-display text-lg font-extrabold text-text">{props.title}</strong>
        <span className="text-sm text-text-2">{props.text}</span>
      </span>
      <span
        className={`flex size-7 flex-none items-center justify-center rounded-full border-[1.5px] ${on ? "border-green-dark bg-green-dark text-white" : "border-line-strong bg-surface"}`}
        aria-hidden="true"
      >
        {on ? <Check size={16} strokeWidth={2.6} /> : null}
      </span>
    </button>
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
