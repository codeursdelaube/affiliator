/**
 * Source unique de vérité pour la liste des données personnelles collectées par Affiliator.
 * Partagée à l'identique entre /conditions et /confidentialite, alignée sur prisma/schema.prisma.
 */

export type PrivacyDataItem = {
  label: string;
  purpose: string;
  recipients: string;
  retention: string;
};

export const PRIVACY_DATA_LIST: readonly PrivacyDataItem[] = [
  {
    label: "Nom complet",
    purpose: "Identifier le compte, la boutique et l'affilié sur les commandes et le suivi.",
    recipients: "Équipe Affiliator, prestataires techniques (hébergement, base de données).",
    retention: "Durée de vie du compte, puis archivage limité aux obligations comptables et légales.",
  },
  {
    label: "Adresse email",
    purpose: "Connexion (Google ou code par email), sécurité du compte et notifications liées au service.",
    recipients: "Supabase Auth, Google (si connexion Google), service d'envoi d'emails.",
    retention: "Durée de vie du compte.",
  },
  {
    label: "Numéro WhatsApp",
    purpose: "Contact lié aux commandes, vérification du compte et attribution des ventes par pays.",
    recipients: "Boutiques (uniquement pour leurs commandes après création), équipe Affiliator.",
    retention: "Durée de vie du compte.",
  },
  {
    label: "Ville ou quartier",
    purpose: "Localiser la boutique (carte affilié) et faciliter la livraison des commandes.",
    recipients: "Affiliés (ville de la boutique uniquement), boutique (ville du client).",
    retention: "Durée de vie du compte.",
  },
  {
    label: "Date de naissance",
    purpose: "Vérifier l'âge minimum de 18 ans à l'inscription et avant tout retrait.",
    recipients: "Équipe Affiliator (jamais affichée publiquement ni partagée avec les boutiques/affiliés).",
    retention: "Durée de vie du compte.",
  },
  {
    label: "Numéro Mobile Money et historique",
    purpose: "Exécuter les retraits des affiliés et afficher le suivi des gains, recharges et retraits.",
    recipients: "SasPay (opérateur de paiement) et équipe Affiliator (validation et comptabilité).",
    retention: "Écritures financières conservées pour la comptabilité, même après fermeture du compte.",
  },
  {
    label: "Coordonnées et message du client",
    purpose: "Permettre le traitement et la livraison de la commande sans création de compte client.",
    recipients: "La boutique concernée uniquement (jamais visibles par l'affilié).",
    retention: "Durée de suivi de la commande et archivage commercial/litiges.",
  },
  {
    label: "Données de paiement",
    purpose: "Vérifier et réconcilier les recharges boutique et versements Mobile Money (références, montants, statuts).",
    recipients: "SasPay et équipe Affiliator (comptabilité et audit).",
    retention: "Conservation comptable légale, même après fermeture du compte.",
  },
  {
    label: "Preuves de livraison et journaux de commande",
    purpose: "Tracer chaque changement de statut d'une commande et résoudre les litiges de manière équitable.",
    recipients: "Équipe Affiliator (modération/litiges) et parties concernées.",
    retention: "Durée de résolution des litiges et archivage comptable.",
  },
  {
    label: "Empreinte chiffrée des clics",
    purpose: "Compter les clics uniques (24 h), éviter les fraudes et limiter les abus (IP tronquée + navigateur salé, jamais d'IP complète).",
    recipients: "Équipe Affiliator uniquement.",
    retention: "Durée nécessaire aux statistiques d'affiliation et à la lutte anti-fraude.",
  },
];
