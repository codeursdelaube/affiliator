import type { Metadata } from "next";
import { ReadingPage } from "@/components/legal/ReadingPage";

export const metadata: Metadata = {
  title: "Charte éthique",
  description:
    "Gagner proprement, ou pas du tout : les règles que boutiques et affiliés acceptent à l’inscription.",
};

const list = "m-0 flex flex-col gap-2 pl-5";

export default function ChartePage() {
  return (
    <ReadingPage
      kicker="Charte éthique"
      title="Gagner proprement, ou pas du tout"
      intro="On ne gagne de l’argent que sur des ventes réelles de vrais produits : pas de rémunération au recrutement, pas de faux clics, pas de produits interdits. Chaque boutique et chaque affilié accepte cette charte à l’inscription."
      sections={[
        {
          id: "produits",
          title: "Des produits réels et honnêtes",
          body: (
            <ul className={list}>
              <li>Seulement des produits réels, légaux, décrits honnêtement.</li>
              <li>
                Les affiliés ne mentent pas sur le produit et indiquent qu’ils touchent une commission quand
                on le leur demande.
              </li>
            </ul>
          ),
        },
        {
          id: "interdits",
          title: "Produits interdits",
          body: (
            <ul className={list}>
              <li>Médicaments et produits de santé non autorisés.</li>
              <li>Jeux d’argent.</li>
              <li>Placements financiers et promesses de gains.</li>
              <li>Contrefaçons.</li>
              <li>Armes.</li>
              <li>Alcool et tabac aux mineurs.</li>
              <li>Contenus pour adultes.</li>
            </ul>
          ),
        },
        {
          id: "pyramide",
          title: "Aucun système pyramidal",
          body: (
            <p className="m-0">
              Aucune commission n’est versée pour le recrutement d’autres affiliés. On gagne uniquement sur
              des ventes confirmées par la boutique et par le client.
            </p>
          ),
        },
        {
          id: "spam",
          title: "Pas de triche, pas de spam",
          body: (
            <ul className={list}>
              <li>Pas de faux clics, de faux avis ni de fausses commandes.</li>
              <li>Partage sur tes propres statuts et conversations ; pas d’envoi massif à des inconnus.</li>
              <li>Un affilié ne touche pas de commission sur ses propres commandes.</li>
            </ul>
          ),
        },
        {
          id: "sanctions",
          title: "Sanctions",
          body: (
            <p className="m-0">
              Selon la gravité : avertissement, suspension, puis exclusion. Les commissions issues d’une
              fraude sont annulées.
            </p>
          ),
        },
      ]}
    />
  );
}
