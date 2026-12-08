/**
 * Textes de l'interface, centralisés pour ajouter le portugais ou l'anglais plus tard.
 * Convention : un objet par espace (common, home, …). Les composants importent `t`.
 */
export const fr = {
  common: {
    signIn: "Se connecter",
    signUp: "Créer un compte",
    search: "Rechercher un produit, une boutique…",
    categories: "Catégories",
    allCategories: "Toutes les catégories",
    seeAll: "Tout voir",
    commission: "Commission",
    perSale: "par vente",
    notifications: "Notifications",
  },
  home: {
    metaTitle: "Affiliator — Vendez plus, gagnez sur WhatsApp",
    metaDescription:
      "Les boutiques publient leurs produits, les jeunes les partagent sur WhatsApp avec leur lien unique et gagnent une commission sur chaque vente confirmée.",
    heroBadge: "Gagne avec ton téléphone",
    heroTitleTop: "Partage.",
    heroTitleBottom: "Encaisse.",
    heroText:
      "Partage les produits des boutiques sur ton statut WhatsApp avec ton lien unique. Chaque vente confirmée te rapporte une commission, retirable sur ton mobile money.",
    heroCtaAffiliate: "Je veux gagner de l'argent",
    heroCtaShop: "J'ai une boutique",
    heroBubbleSale: "Nouvelle vente confirmée",
    heroBubbleCommission: "Commission reçue",
    promoShopKicker: "Pour les boutiques",
    promoShopTitle: "Des dizaines de vendeurs, zéro pub",
    promoShopText: "Vous ne payez que les ventes réelles.",
    promoShopCta: "Ouvrir ma boutique",
    promoAffiliateKicker: "Pour les affiliés",
    promoAffiliateTitle: "Jusqu'à 12 % par vente",
    promoAffiliateText: "Retrait dès 2 000 FCFA.",
    promoAffiliateCta: "Voir les produits",
    popularTitle: "Produits populaires à partager",
    popularSubtitle: "La commission que tu touches est affichée sur chaque produit.",
    stepsTitle: "Comment ça marche",
    stepsAffiliateTitle: "Côté affilié",
    stepsShopTitle: "Côté boutique",
    stepsAffiliate: [
      { title: "Choisis un produit", text: "Parcours le catalogue et rejoins le programme de la boutique." },
      { title: "Partage ton lien", text: "Un clic : photo, prix et lien prêts pour ton statut WhatsApp." },
      { title: "Encaisse", text: "Vente confirmée et reçue = commission, retirable sur mobile money." },
    ],
    stepsShop: [
      {
        title: "Créez votre vitrine",
        text: "Logo, produits, photos : en moins de 10 minutes sur téléphone.",
      },
      {
        title: "Fixez la commission",
        text: "Pourcentage ou montant fixe, ouvert à tous ou sur approbation.",
      },
      {
        title: "Rechargez et vendez",
        text: "Les commissions sont prélevées seulement sur les ventes validées.",
      },
    ],
    features: [
      { title: "Mobile money", text: "Recharges et retraits via SasPay" },
      { title: "Commissions garanties", text: "Portefeuille prépayé par la boutique" },
      { title: "Tout sur WhatsApp", text: "Commandes et partages en 1 clic" },
      { title: "Zéro frais affilié", text: "S'inscrire et partager est gratuit" },
    ],
    charterTitle: "Une charte claire, pas de pyramide",
    charterText:
      "On ne gagne de l'argent que sur des ventes réelles de vrais produits : aucune commission sur le recrutement, pas de faux clics, pas de produits interdits.",
    charterCta: "Lire la charte",
    footerTagline: "La plateforme d'affiliation des boutiques et des jeunes, sur WhatsApp.",
    footerRights: "Tous droits réservés.",
  },
} as const;

export const t = fr;
