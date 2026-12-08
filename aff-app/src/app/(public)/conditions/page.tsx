import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/legal/ReadingPage";
import { Notice } from "@/components/ui/Notice";
import { APP_NAME, DEFAULT_SETTINGS } from "@/config/settings";
import { formatFcfa } from "@/lib/format";

export const metadata: Metadata = { title: "Conditions d’utilisation" };

const list = "m-0 flex flex-col gap-2 pl-5";
const s = DEFAULT_SETTINGS;

// TODO(juridique) : texte à faire relire et compléter par un juriste avant le lancement
// (mentions légales, éditeur, droit applicable, données personnelles).
export default function ConditionsPage() {
  return (
    <ReadingPage
      kicker="Conditions d’utilisation"
      title={`Comment fonctionne ${APP_NAME}`}
      intro={`${APP_NAME} met en relation des boutiques et des affiliés qui partagent leurs produits sur WhatsApp. Le client paie la boutique directement ; seules les commissions passent par ${APP_NAME}.`}
      notice={
        <Notice tone="money">
          Version provisoire : ce résumé décrit les règles de fonctionnement. Le texte juridique complet sera
          publié avant le lancement.
        </Notice>
      }
      sections={[
        {
          id: "compte",
          title: "Ton compte",
          body: (
            <ul className={list}>
              <li>Connexion avec Google ou par un code reçu par email ; un numéro WhatsApp est demandé à l’inscription.</li>
              <li>Le numéro de retrait mobile money est vérifié par un code SMS avant le premier retrait.</li>
              <li>Un même compte peut être boutique et affilié.</li>
              <li>Il faut avoir 18 ans pour retirer de l’argent.</li>
              <li>
                En t’inscrivant, tu acceptes la <Link href="/charte">charte éthique</Link>.
              </li>
            </ul>
          ),
        },
        {
          id: "commissions",
          title: "Commissions",
          body: (
            <ul className={list}>
              <li>
                Une commission n’est due que pour une commande confirmée par la boutique et par le client. Les
                clics ne rapportent rien.
              </li>
              <li>Le montant est fixé par la boutique et figé au moment de la commande.</li>
              <li>
                La commission devient disponible après un délai de validation ({s.defaultValidationDays} jours
                par défaut) suivant la réception par le client.
              </li>
              <li>
                Une commande annulée libère la commission ; une commande contestée la gèle jusqu’à la décision
                de l’équipe.
              </li>
            </ul>
          ),
        },
        {
          id: "boutiques",
          title: "Boutiques",
          body: (
            <ul className={list}>
              <li>
                La boutique recharge un portefeuille de commissions par mobile money (minimum{" "}
                {formatFcfa(s.minTopup)}).
              </li>
              <li>
                Une commande ne peut être confirmée que si le portefeuille couvre la commission et la part de
                la plateforme.
              </li>
              <li>
                La plateforme prélève une part de {s.platformRateBps / 100} % de chaque commission validée,
                payée par la boutique en plus de la commission.
              </li>
            </ul>
          ),
        },
        {
          id: "retraits",
          title: "Retraits des affiliés",
          body: (
            <ul className={list}>
              <li>L’affilié ne paie jamais rien.</li>
              <li>
                Retrait vers mobile money à partir de {formatFcfa(s.minPayout)}, un seul retrait en cours à la
                fois.
              </li>
              <li>
                Après un changement de numéro de retrait, aucun retrait n’est possible pendant 48 heures.
              </li>
              <li>Un retrait échoué est rendu au solde de l’affilié.</li>
            </ul>
          ),
        },
        {
          id: "donnees",
          title: "Données personnelles",
          body: (
            <p className="m-0">
              Nous collectons le minimum : nom, email, téléphone, ville. Nous ne stockons jamais ton adresse IP
              complète. Détails dans la <Link href="/confidentialite">politique de confidentialité</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
