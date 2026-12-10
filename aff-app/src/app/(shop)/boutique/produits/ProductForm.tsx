"use client";

import { ArrowLeft, ImagePlus, X } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { Field, FormFeedback } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";
import { MAX_PRODUCT_IMAGES, PRODUCT_CATEGORIES } from "@/config/settings";
import { computeCommission, type CommissionRule } from "@/lib/commission";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { ACCEPTED_IMAGES, resizeImage } from "@/lib/image-resize";
import { saveProductAction, type ProductFormState } from "./actions";

const p = t.shop.products;

type Photo = { key: string; url: string } & ({ kind: "existing"; id: string } | { kind: "new"; file: File });

export type ProductFormValues = {
  id?: string;
  title: string;
  description: string;
  price: string;
  category: string;
  available: boolean;
  visible: boolean;
  inProgram: boolean;
  images: { id: string; url: string }[];
};

export function ProductForm({
  initial,
  rule,
  platformRateBps,
}: {
  initial: ProductFormValues;
  rule: CommissionRule | null;
  platformRateBps: number;
}) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProductAction, {
    status: "idle",
  });
  const [photos, setPhotos] = useState<Photo[]>(() =>
    initial.images.map((i) => ({ kind: "existing", id: i.id, url: i.url, key: i.id })),
  );
  const [preparing, setPreparing] = useState(false);
  const [photoError, setPhotoError] = useState<string>();
  const [dragOver, setDragOver] = useState(false);
  const [price, setPrice] = useState(initial.price);
  const fileRef = useRef<HTMLInputElement>(null);
  const counter = useRef(0);

  // Libère les aperçus locaux.
  const blobs = useRef(new Set<string>());
  useEffect(() => {
    const set = blobs.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  async function addFiles(list: FileList | File[] | null | undefined) {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!files.length) return;
    setPhotoError(undefined);
    const room = MAX_PRODUCT_IMAGES - photos.length;
    if (files.length > room) setPhotoError(p.tooManyPhotos);
    setPreparing(true);
    try {
      const added: Photo[] = [];
      for (const f of files.slice(0, Math.max(0, room))) {
        try {
          const file = await resizeImage(f);
          const url = URL.createObjectURL(file);
          blobs.current.add(url);
          added.push({ kind: "new", file, url, key: `n${counter.current++}` });
        } catch {
          setPhotoError("Une photo n'a pas pu être lue. Essaie en JPEG ou PNG.");
        }
      }
      setPhotos((cur) => [...cur, ...added].slice(0, MAX_PRODUCT_IMAGES));
    } finally {
      setPreparing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (photos.length === 0) {
      setPhotoError(p.photoNeeded);
      return;
    }
    const fd = new FormData(e.currentTarget);
    fd.delete("photoInput");
    const order: string[] = [];
    let n = 0;
    for (const photo of photos) {
      if (photo.kind === "existing") order.push(`e:${photo.id}`);
      else {
        order.push(`n:${n}`);
        fd.set(`file_${n}`, photo.file);
        n++;
      }
    }
    fd.set("order", JSON.stringify(order));
    startTransition(() => action(fd));
  }

  const priceValue = Number(price.replace(/[^\d]/g, ""));
  const earn =
    rule && priceValue >= 1 && Number.isSafeInteger(priceValue)
      ? computeCommission(rule, priceValue, 1, platformRateBps).affiliateAmount
      : null;
  const err = state.errors ?? {};
  const shownPhotoError = photoError ?? err.photos;

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {initial.id ? <input type="hidden" name="productId" value={initial.id} /> : null}

      {/* Photos */}
      <section
        aria-labelledby="photos-title"
        className="flex flex-col gap-3 self-start rounded-[20px] border border-line bg-surface p-5"
      >
        <div className="flex flex-col gap-1">
          <h2 id="photos-title" className="m-0 text-lg font-extrabold">
            {p.photos}
          </h2>
          <p className="m-0 text-[13px] text-muted">{p.photosHelp}</p>
        </div>

        {photos.length > 0 ? (
          <ul className="m-0 grid list-none grid-cols-3 gap-2.5 p-0">
            {photos.map((photo, i) => (
              <li key={photo.key} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local ou image distante */}
                <img
                  src={photo.url}
                  alt={`Photo ${i + 1}`}
                  className={`aspect-square w-full rounded-xl object-cover ${i === 0 ? "ring-2 ring-green-dark ring-offset-2" : ""}`}
                />
                <button
                  type="button"
                  aria-label={`${p.removePhoto} ${i + 1}`}
                  onClick={() => setPhotos((cur) => cur.filter((x) => x.key !== photo.key))}
                  className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full bg-green-ink/80 text-white"
                >
                  <X size={16} strokeWidth={2.4} aria-hidden="true" />
                </button>
                {i === 0 ? (
                  <span className="absolute bottom-1.5 left-1.5 rounded-md bg-green-dark px-1.5 py-0.5 text-[11px] font-bold text-white">
                    {p.main}
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`${p.makeMain} : photo ${i + 1}`}
                    onClick={() => setPhotos((cur) => [photo, ...cur.filter((x) => x.key !== photo.key)])}
                    className="absolute bottom-1.5 left-1.5 flex h-7 items-center gap-1 rounded-md bg-surface/90 px-1.5 text-[11px] font-semibold text-text"
                  >
                    <ArrowLeft size={12} strokeWidth={2.4} aria-hidden="true" />
                    1re
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : null}

        {photos.length < MAX_PRODUCT_IMAGES ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void addFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed px-4 py-8 text-center ${
              dragOver ? "border-green-dark bg-wa-tint" : "border-wa-line bg-wa-tint/50"
            }`}
          >
            <ImagePlus size={28} strokeWidth={2} className="text-green-dark" aria-hidden="true" />
            <p className="m-0 text-sm text-text-2">
              <span className="hidden sm:inline">{p.dropHere} </span>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={preparing}
                className="font-semibold text-green-dark underline underline-offset-2"
              >
                {p.choose}
              </button>
            </p>
            <input
              ref={fileRef}
              name="photoInput"
              type="file"
              accept={ACCEPTED_IMAGES}
              multiple
              className="sr-only"
              tabIndex={-1}
              aria-label={p.photos}
              onChange={(e) => void addFiles(e.target.files)}
            />
          </div>
        ) : null}
        {preparing ? (
          <p role="status" className="m-0 text-sm text-muted">
            {p.preparing}
          </p>
        ) : null}
        {shownPhotoError ? <FormFeedback status="error" message={shownPhotoError} /> : null}
      </section>

      {/* Champs */}
      <section className="flex flex-col gap-5 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <Field id="title" label={p.titleLabel} error={err.title}>
          <input
            id="title"
            name="title"
            required
            maxLength={80}
            defaultValue={initial.title}
            aria-invalid={!!err.title || undefined}
            className="field"
          />
        </Field>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field id="price" label={p.priceLabel} error={err.price}>
            <div className="relative">
              <input
                id="price"
                name="price"
                inputMode="numeric"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                aria-invalid={!!err.price || undefined}
                className="field pr-16"
              />
              <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-semibold text-muted">
                FCFA
              </span>
            </div>
          </Field>
          <Field id="category" label={p.categoryLabel} error={err.category}>
            <select
              id="category"
              name="category"
              required
              defaultValue={initial.category}
              aria-invalid={!!err.category || undefined}
              className="field"
            >
              <option value="" disabled>
                {p.categoryChoose}
              </option>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {earn !== null ? (
          <p className="m-0 self-start rounded-lg bg-gold-soft px-2.5 py-1 text-sm font-semibold text-gold-ink">
            {p.earn(formatFcfa(earn))}
          </p>
        ) : null}

        <Field id="description" label={p.descriptionLabel} help={p.descriptionHelp} error={err.description}>
          <textarea
            id="description"
            name="description"
            rows={5}
            maxLength={2000}
            defaultValue={initial.description}
            aria-describedby="description-help"
            className="field h-auto py-3"
          />
        </Field>

        <div className="flex flex-col gap-3 border-t border-divider pt-4">
          <Switch name="available" label={p.available} defaultChecked={initial.available} />
          <Switch name="visible" label={p.visible} help={p.visibleHelp} defaultChecked={initial.visible} />
          <Switch
            name="inProgram"
            label={p.inProgram}
            help={p.inProgramHelp}
            defaultChecked={initial.inProgram}
          />
        </div>

        <FormFeedback
          status={state.status}
          message={state.errors ? undefined : state.message}
          id="product-feedback"
        />
        <button
          type="submit"
          disabled={pending || preparing}
          className={buttonClass("primary", "lg", "sm:self-start")}
        >
          {pending ? p.saving : initial.id ? p.save : p.create}
        </button>
      </section>
    </form>
  );
}
