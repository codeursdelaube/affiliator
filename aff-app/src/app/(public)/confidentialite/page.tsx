import type { Metadata } from "next";
import Link from "next/link";
import { ReadingPage } from "@/components/legal/ReadingPage";
import { Notice } from "@/components/ui/Notice";
import { PRIVACY_DATA_LIST } from "@/config/privacy-data";
import { APP_NAME } from "@/config/settings";

export const metadata: Metadata = { title: "Confidentialité" };

const list = "m-0 flex flex-col gap-2 pl-5";

// TODO(juridique) : à faire relire avant le lancement (responsable du traitement, durées légales exactes).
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
          title: "Données collectées, finalité, destinataires et conservation",
          body: (
            <div className="flex flex-col gap-3">
              <p className="m-0 text-sm text-text-2">
                Cette liste est strictement identique à celle des{" "}
                <Link href="/conditions#donnees">conditions d’utilisation</Link> et correspond aux champs
                enregistrés dans la base de données.
              </p>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {PRIVACY_DATA_LIST.map((item) => (
                  <li key={item.label} className="rounded-2xl border border-line bg-surface p-4 text-sm">
                    <strong className="block text-[15px] text-text">{item.label}</strong>
                    <span className="mt-1 block text-text-2">
                      <strong>Finalité :</strong> {item.purpose}
                    </span>
                    <span className="mt-0.5 block text-text-2">
                      <strong>Destinataires :</strong> {item.recipients}
                    </span>
                    <span className="mt-0.5 block text-text-2">
                      <strong>Conservation :</strong> {item.retention}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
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
