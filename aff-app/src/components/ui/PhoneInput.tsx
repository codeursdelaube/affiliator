"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { COUNTRIES, DEFAULT_COUNTRY, findCountry } from "@/lib/phone";

/** Indicatif pays (vrai <select> accessible, habillé en bouton) + numéro, 56px. */
export function PhoneInput({
  id,
  countryLabel,
  defaultCountry = DEFAULT_COUNTRY,
  defaultValue,
  country: controlledCountry,
  onCountryChange,
  value: controlledValue,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  countryLabel: string;
  defaultCountry?: string;
  defaultValue?: string;
  country?: string;
  onCountryChange?: (code: string) => void;
  value?: string;
  onChange?: (val: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [innerCountry, setInnerCountry] = useState(defaultCountry);
  const country = controlledCountry ?? innerCountry;
  const setCountry = onCountryChange ?? setInnerCountry;
  const current = findCountry(country) ?? COUNTRIES[0];
  return (
    <div className="flex gap-2">
      <div className="relative flex h-14 flex-none items-center gap-1.5 rounded-[14px] border-[1.5px] border-line-strong bg-surface px-3.5 font-semibold focus-within:border-2 focus-within:border-green-dark">
        <span aria-hidden="true">+{current.dial}</span>
        <ChevronDown size={14} strokeWidth={2.4} className="text-muted" aria-hidden="true" />
        <select
          name="country"
          aria-label={countryLabel}
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} (+{c.dial})
            </option>
          ))}
        </select>
      </div>
      <input
        id={id}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        required
        {...(controlledValue !== undefined
          ? { value: controlledValue, onChange: (e) => onChange?.(e.target.value) }
          : { defaultValue })}
        placeholder={current.example}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="field text-lg tracking-[0.5px]"
      />
    </div>
  );
}
