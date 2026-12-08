"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { startTransition, useActionState, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, FormFeedback } from "@/components/ui/Field";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { APP_DOMAIN } from "@/config/settings";
import { t } from "@/lib/i18n/fr";
import { ACCEPTED_IMAGES, resizeImage } from "@/lib/image-resize";
import { slugify } from "@/lib/slug";
import { saveShopAction, type ShopFormState } from "./actions";

const s = t.shop.settings;

export type ShopFormValues = {
  name: string;
  slug: string;
  description: string;
  city: string;
  country: string;
  national: string;
  logoUrl: string | null;
};

export function ShopForm({ initial, isNew }: { initial: ShopFormValues; isNew: boolean }) {
  const [state, action, pending] = useActionState<ShopFormState, FormData>(saveShopAction, { status: "idle" });
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [logo, setLogo] = useState<{ file: File; preview: string } | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const shownLogo = logo?.preview ?? (removeLogo ? null : initial.logoUrl);

  async function pickLogo(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const resized = await resizeImage(file, 512, 0.85);
      setLogo({ file: resized, preview: URL.createObjectURL(resized) });
      setRemoveLogo(false);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.delete("logoInput");
    if (logo) fd.set("logo", logo.file);
    fd.set("removeLogo", removeLogo ? "1" : "0");
    startTransition(() => action(fd));
  }

  const err = state.errors ?? {};
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <div className="flex items-center gap-4">
        <span className="flex size-20 flex-none items-center justify-center overflow-hidden rounded-[18px] border border-line bg-photo text-xs text-muted">
          {shownLogo ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:) ou logo distant
            <img src={shownLogo} alt="" className="size-full object-cover" />
          ) : (
            s.logo
          )}
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className={buttonClass("outline", "sm")}
          >
            <ImagePlus size={16} strokeWidth={2.2} aria-hidden="true" />
            {shownLogo ? s.logoChange : s.logoAdd}
          </button>
          {shownLogo ? (
            <button
              type="button"
              onClick={() => {
                setLogo(null);
                setRemoveLogo(true);
              }}
              className={buttonClass("ghost", "sm")}
            >
              <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
              {s.logoRemove}
            </button>
          ) : null}
          <input
            ref={fileRef}
            name="logoInput"
            type="file"
            accept={ACCEPTED_IMAGES}
            className="sr-only"
            aria-label={s.logo}
            tabIndex={-1}
            onChange={(e) => pickLogo(e.target.files?.[0])}
          />
        </div>
      </div>
      {err.logo ? <FormFeedback status="error" message={err.logo} /> : null}

      <Field id="name" label={s.name} error={err.name}>
        <input
          id="name"
          name="name"
          required
          maxLength={60}
          defaultValue={initial.name}
          aria-invalid={!!err.name || undefined}
          onChange={(e) => {
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          className="field"
        />
      </Field>

      <Field id="slug" label={s.slug} help={s.slugHelp} error={err.slug}>
        <div className="flex items-center overflow-hidden rounded-[14px] border-[1.5px] border-line-strong bg-surface focus-within:border-2 focus-within:border-green-dark">
          <span className="flex-none pl-4 text-[15px] text-muted">{APP_DOMAIN}/b/</span>
          <input
            id="slug"
            name="slug"
            value={slug}
            maxLength={40}
            aria-invalid={!!err.slug || undefined}
            aria-describedby="slug-help"
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
            }}
            className="h-[53px] min-w-0 flex-1 bg-transparent pr-4 text-base outline-none"
          />
        </div>
      </Field>

      <Field id="phone" label={s.whatsapp} help={s.whatsappHelp} error={err.whatsapp}>
        <PhoneInput
          id="phone"
          countryLabel={t.auth.countryLabel}
          defaultCountry={initial.country}
          defaultValue={initial.national}
          invalid={!!err.whatsapp}
          describedBy="phone-help"
        />
      </Field>

      <Field id="city" label={s.city}>
        <input id="city" name="city" maxLength={80} defaultValue={initial.city} className="field" />
      </Field>

      <Field id="description" label={s.description} help={s.descriptionHelp}>
        <textarea
          id="description"
          name="description"
          rows={4}
          maxLength={600}
          defaultValue={initial.description}
          aria-describedby="description-help"
          className="field h-auto py-3"
        />
      </Field>

      <FormFeedback status={state.status} message={state.errors ? undefined : state.message} id="shop-feedback" />
      <button type="submit" disabled={pending || busy} className={buttonClass("primary", "lg", "sm:self-start")}>
        {isNew ? s.create : s.save}
      </button>
    </form>
  );
}
