import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/legal/ReadingPage";
import { Notice } from "@/components/ui/Notice";
import { APP_NAME } from "@/config/settings";

export const metadata: Metadata = { title: "Confidentialité" };

const list = "m-0 flex flex-col gap-2 pl-5";

// TODO(juridique) : à faire relire avant le lancement (responsable du traitement, durées de
// conservation exactes, autorité de contrôle du pays de lancement).
export default function PrivacyPage() {
  return (
    <ReadingPage
      kicker="Confidentialité"
      title="Ce que nous faisons de tes données"
      intro={`${APP_NAME} collecte le minimum nécessaire pour faire fonctionner les commandes et payer les commissions. Nous ne vendons aucune donnée.`}
      notice={
        <Notice tone="money">
          Version provisoire : ce résumé décrit ce que fait l’application. Le texte juridique complet sera
          publié avant le lancement.
        </Notice>
      }
      sections={[
        {
          id: "collecte",
          title: "Ce que nous collectons",
          body: (
            <ul className={list}>
              <li>
                <strong>Ton compte</strong> : nom, email (connexion Google ou code par email), numéro WhatsApp,
                ville ; pour les affiliés, la date de naissance (il faut 18 ans pour retirer).
              </li>
              <li>
                <strong>Les retraits</strong> : le numéro mobile money, vérifié par un code SMS, et
                l’historique de tes gains et retraits.
              </li>
              <li>
                <strong>Les commandes</strong> : nom, numéro WhatsApp, ville et message du client, transmis à
                la boutique pour qu’elle le contacte et le livre.
              </li>
              <li>
                <strong>Les clics sur les liens</strong> : une empreinte chiffrée (adresse IP tronquée et
                navigateur). Nous ne stockons jamais ton adresse IP complète.
              </li>
            </ul>
          ),
        },
        {
          id: "cookies",
          title: "Cookies",
          body: (
            <ul className={list}>
              <li>Un cookie de session, pour rester connecté.</li>
              <li>
                Un cookie « aff » de 30 jours quand tu ouvres le lien d’un affilié, pour lui attribuer la vente.
                Il ne contient que l’identifiant du lien.
              </li>
              <li>Aucun cookie publicitaire, aucun traceur tiers.</li>
            </ul>
          ),
        },
        {
          id: "partage",
          title: "Avec qui",
          body: (
            <ul className={list}>
              <li>La boutique voit les coordonnées du client de ses commandes, jamais celles des affiliés.</li>
              <li>L’affilié voit ses ventes, sans le numéro des clients.</li>
              <li>
                Nos prestataires techniques, uniquement pour faire fonctionner le service : hébergement de
                l’application et de la base de données, connexion Google, paiements et retraits mobile money
                (SasPay), envoi des SMS de vérification.
              </li>
            </ul>
          ),
        },
        {
          id: "conservation",
          title: "Combien de temps",
          body: (
            <p className="m-0">
              Les données du compte sont gardées tant que le compte existe. Les écritures d’argent (commissions,
              recharges, retraits) sont conservées pour la comptabilité, même après la fermeture du compte.
            </p>
          ),
        },
        {
          id: "droits",
          title: "Tes droits",
          body: (
            <p className="m-0">
              Tu peux demander à voir, corriger ou supprimer tes données en écrivant à l’équipe depuis la page{" "}
              <Link href="/contact">Contact</Link> (sujet « Mes données personnelles »).
            </p>
          ),
        },
      ]}
    />
  );
}
