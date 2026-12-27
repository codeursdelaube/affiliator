"use client";

import { Send } from "lucide-react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/Button";
import { FormFeedback } from "@/components/ui/Field";
import { BROADCAST_AUDIENCES, SAFE_HREF_OPTIONS } from "@/lib/notifications";
import { broadcastNotificationAction } from "../actions";

const PRESETS = [
  {
    label: "Boutiques sans produit",
    audience: "shops_no_products",
    title: "Ajoute ton premier produit",
    body: "Ta boutique est prête ! Ajoute un premier produit pour que les affiliés puissent le partager et te générer des ventes.",
    href: "/boutique/produits/nouveau",
  },
  {
    label: "Astuce recruter des affiliés",
    audience: "shops_all",
    title: "Astuce pour trouver des affiliés",
    body: "Partage le lien de ta vitrine sur TikTok et en statut WhatsApp en indiquant la commission offerte par vente.",
    href: "/boutique/programme",
  },
  {
    label: "Astuce partage WhatsApp (affiliés)",
    audience: "affiliates_all",
    title: "Astuce pour tes premières ventes",
    body: "Choisis un produit dans le catalogue et publie-le en statut WhatsApp ce soir avec ton lien unique.",
    href: "/affilie/catalogue",
  },
] as const;

export function BroadcastForm() {
  const [state, formAction] = useActionState(broadcastNotificationAction, { status: "idle" });
  const [audience, setAudience] = useState("shops_no_products");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [href, setHref] = useState("/boutique/produits/nouveau");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setAudience(preset.audience);
              setTitle(preset.title);
              setBody(preset.body);
              setHref(preset.href);
            }}
            className={buttonClass("outline", "sm")}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form action={formAction} className="grid gap-4 rounded-[20px] border border-line bg-surface p-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2">
          Audience cible
          <select
            name="audience"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            required
            className="field h-11 text-sm font-normal"
          >
            {BROADCAST_AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2">
          Page ouverte au clic
          <select
            name="href"
            value={href}
            onChange={(e) => setHref(e.target.value)}
            required
            className="field h-11 text-sm font-normal"
          >
            {SAFE_HREF_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2 sm:col-span-2">
          Titre de la notification
          <input
            name="title"
            type="text"
            required
            minLength={3}
            maxLength={90}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex. Ajoute ton premier produit"
            className="field h-11 text-sm font-normal"
          />
        </label>

        <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-2 sm:col-span-2">
          Message
          <textarea
            name="body"
            required
            minLength={5}
            maxLength={300}
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Rédige un message court et utile..."
            className="field h-auto py-3 text-sm font-normal"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <SubmitButton />
          <FormFeedback status={state.status} message={state.message} />
        </div>
      </form>
    </div>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        if (!window.confirm("Envoyer cette notification in-app et push à l'audience choisie ?")) {
          e.preventDefault();
        }
      }}
      className={buttonClass("primary", "md")}
    >
      <Send size={16} strokeWidth={2.2} aria-hidden="true" />
      {pending ? "Envoi en cours..." : "Envoyer la notification"}
    </button>
  );
}
