import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/legal/ReadingPage";
import { Notice } from "@/components/ui/Notice";
import { PRIVACY_DATA_LIST } from "@/config/privacy-data";
import { APP_NAME, DEFAULT_SETTINGS } from "@/config/settings";
import { formatFcfa } from "@/lib/format";

export const metadata: Metadata = { title: "Conditions d’utilisation" };

const list = "m-0 flex flex-col gap-2 pl-5";
const s = DEFAULT_SETTINGS;

// TODO(juridique) : texte à faire relire et compléter par un juriste avant le lancement.
export default function ConditionsPage() {
  return (
    <ReadingPage
      kicker="Conditions d’utilisation"
      title={`Comment fonctionne ${APP_NAME}`}
      intro={`${APP_NAME} met en relation des boutiques et des affiliés qui partagent leurs produits sur WhatsApp. Les commandes sont enregistrées sur ${APP_NAME} et les commissions sont sécurisées via le portefeuille prépayé de la boutique.`}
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
              <li>Connexion avec Google ou par un code reçu par email ; un numéro WhatsApp et la date de naissance sont demandés à l’inscription.</li>
              <li>Le numéro de retrait Mobile Money est vérifié avant l’envoi automatique du retrait (sinon validation manuelle par l’équipe).</li>
              <li>Un même compte peut être boutique et affilié.</li>
              <li>Il faut avoir au moins 18 ans pour utiliser la plateforme (boutiques et affiliés).</li>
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
                Une commission n’est due que pour une commande confirmée et reçue via un lien ou code affilié. Les
                clics ne rapportent rien.
              </li>
              <li>Le montant est fixé par la boutique et figé au moment de la commande.</li>
              <li>
                La commission devient disponible {s.defaultValidationDays} jours après la réception par le client.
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
                La boutique recharge un portefeuille de commissions par Mobile Money (minimum{" "}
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
              <li>
                Les textes produits ne doivent contenir ni numéro de téléphone, ni lien externe, ni email.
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
                Retrait vers Mobile Money à demander à partir de {formatFcfa(s.minPayout)}, un seul retrait en cours à la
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
            <div className="flex flex-col gap-3">
              <p className="m-0">
                Liste complète des données collectées (identique à la{" "}
                <Link href="/confidentialite">politique de confidentialité</Link>) :
              </p>
              <ul className={list}>
                {PRIVACY_DATA_LIST.map((item) => (
                  <li key={item.label}>
                    <strong>{item.label}</strong> — {item.purpose}
                  </li>
                ))}
              </ul>
            </div>
          ),
        },
      ]}
    />
  );
}
