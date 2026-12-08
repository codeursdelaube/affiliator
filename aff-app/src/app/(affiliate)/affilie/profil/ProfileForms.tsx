"use client";

import { useActionState, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { t } from "@/lib/i18n/fr";
import {
  becomeAffiliateAction,
  type FormState,
  updateIdentityAction,
  updatePayoutPhoneAction,
} from "./actions";

function Feedback({ state, id }: { state: FormState; id: string }) {
  if (!state.message) return null;
  return (
    <p
      id={id}
      role={state.status === "error" ? "alert" : "status"}
      className={`m-0 text-sm font-medium ${state.status === "error" ? "text-danger" : "text-green-dark"}`}
    >
      {state.message}
    </p>
  );
}

export function IdentityForm({ fullName, city }: { fullName: string; city: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateIdentityAction, {
    status: "idle",
  });
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="fullName" className="text-sm font-semibold">
          {t.profile.nameLabel}
        </label>
        <input
          id="fullName"
          name="fullName"
          defaultValue={fullName}
          required
          autoComplete="name"
          className="field"
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="city" className="text-sm font-semibold">
          {t.profile.cityLabel}
        </label>
        <input id="city" name="city" defaultValue={city} autoComplete="address-level2" className="field" />
      </div>
      <Feedback state={state} id="identity-feedback" />
      <button type="submit" disabled={pending} className={buttonClass("outline", "md", "self-start")}>
        {t.profile.save}
      </button>
    </form>
  );
}

export function PayoutPhoneForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(updatePayoutPhoneAction, {
    status: "idle",
  });
  if (!open && state.status !== "error") {
    return (
      <div className="flex flex-col gap-2">
        <Feedback state={state} id="payout-feedback" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={buttonClass("outline", "md", "self-start")}
        >
          {t.profile.payoutChange}
        </button>
      </div>
    );
  }
  return (
    <form
      action={(data) => {
        action(data);
        setOpen(false);
      }}
      className="flex flex-col gap-3"
    >
      <label htmlFor="payoutPhone" className="text-sm font-semibold">
        {t.profile.payoutTitle}
      </label>
      <PhoneInput id="payoutPhone" countryLabel={t.auth.countryLabel} invalid={state.status === "error"} />
      <p className="m-0 text-[13px] text-gold-text">{t.profile.payoutWarning}</p>
      <Feedback state={state} id="payout-feedback" />
      <button type="submit" disabled={pending} className={buttonClass("primary", "md", "self-start")}>
        {t.profile.save}
      </button>
    </form>
  );
}

export function BecomeAffiliateForm({ birthDate }: { birthDate: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(becomeAffiliateAction, {
    status: "idle",
  });
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="birthDate" className="text-sm font-semibold">
        {t.welcome.birthLabel}
      </label>
      <input
        id="birthDate"
        name="birthDate"
        type="date"
        required
        defaultValue={birthDate}
        max={new Date().toISOString().slice(0, 10)}
        className="field max-w-xs"
      />
      <p className="m-0 text-[13px] text-muted">{t.welcome.birthHelp}</p>
      <Feedback state={state} id="affiliate-feedback" />
      <button type="submit" disabled={pending} className={buttonClass("money", "md", "self-start")}>
        {t.profile.addAffiliate}
      </button>
    </form>
  );
}
