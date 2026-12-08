import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/legal/ReadingPage";
import { APP_NAME } from "@/config/settings";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: `Une question sur une commande, une recharge ou un retrait ? Écris à l’équipe ${APP_NAME}.`,
};

const list = "m-0 flex flex-col gap-2 pl-5";

export default function ContactPage() {
  return (
    <ReadingPage
      kicker="Contact"
      title="Besoin d’aide ?"
      intro={`Le plus rapide dépend de ta question. Pour tout le reste, l’équipe ${APP_NAME} te répond par WhatsApp ou par email.`}
      sections={[
        {
          id: "rapide",
          title: "Le plus rapide",
          body: (
            <ul className={list}>
              <li>
                <strong>Une commande</strong> : écris d’abord à la boutique (bouton WhatsApp sur la page du
                produit). Un problème à la livraison ? Utilise « Signaler un problème » sur le lien de suivi
                reçu de la boutique : la commission est gelée le temps que l’équipe tranche.
              </li>
              <li>
                <strong>Un produit douteux</strong> : « Signaler ce produit », en bas de sa page.
              </li>
              <li>
                <strong>Tes données</strong> : voir la <Link href="/confidentialite">politique de confidentialité</Link>.
              </li>
            </ul>
          ),
        },
        { id: "ecrire", title: "Écrire à l’équipe", body: <ContactForm /> },
      ]}
    />
  );
}
