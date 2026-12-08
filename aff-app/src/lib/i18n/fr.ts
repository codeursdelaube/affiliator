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
    metaTitle: "Affiliator — Partage sur WhatsApp, gagne sur chaque vente",
    metaDescription:
      "Les boutiques publient leurs produits. Tu les partages à tes contacts avec ton lien unique. Quand une vente est confirmée, ta commission tombe sur ton mobile money.",
    nav: [
      { href: "#comment", label: "Comment ça marche" },
      { href: "#confiance", label: "Confiance" },
      { href: "#exemple", label: "Combien je gagne ?" },
      { href: "#charte", label: "Charte" },
    ],
    start: "Commencer",
    heroBadge: "Affiliation honnête, pensée pour WhatsApp",
    heroTitleTop: "Partage sur WhatsApp.",
    heroTitleBottom: "Gagne sur chaque vente.",
    heroText:
      "Les boutiques publient leurs produits. Tu les partages à tes contacts avec ton lien unique. Quand une vente est confirmée, ta commission tombe sur ton mobile money.",
    heroCtaAffiliate: "Je veux gagner des commissions",
    heroCtaShop: "J'ai une boutique",
    heroChecks: ["Inscription gratuite", "Payé par mobile money", "Sans recrutement, sans pyramide"],
    phone: {
      statusOf: "Statut d'Aïcha",
      ago: "il y a 5 min",
      productTitle: "Sac en osier tressé",
      productPrice: 15000,
      linkCode: "k7Qx2mWa",
      bubble: "Il reste du stock, commande par mon lien !",
      commissionLabel: "Ta commission sur cette vente",
      commission: 1500,
    },
    howKicker: "Comment ça marche",
    howTitle: "Trois étapes de chaque côté",
    howShopTitle: "Pour les boutiques",
    howShop: [
      { title: "Crée ta vitrine", text: "Ajoute tes produits avec photos et prix, depuis ton téléphone." },
      {
        title: "Fixe ta commission",
        text: "Un pourcentage ou un montant fixe, et recharge ton portefeuille de commissions.",
      },
      {
        title: "Reçois des commandes",
        text: "Les clients arrivent sur ton WhatsApp avec un numéro de commande. Tu ne paies que les ventes livrées.",
      },
    ],
    howAffiliateTitle: "Pour les affiliés",
    howAffiliate: [
      {
        title: "Choisis des produits",
        text: "La commission est affichée sur chaque produit, avant de partager.",
      },
      {
        title: "Partage ton lien",
        text: "Photos et texte prêts : un clic pour ton statut ou tes groupes WhatsApp.",
      },
      {
        title: "Retire tes gains",
        text: "Après validation de la vente, retire vers Orange Money, MTN MoMo, Wave ou Moov Money.",
      },
    ],
    trustKicker: "Confiance",
    trustTitle: "Chaque franc est tracé, de la commande au retrait",
    trust: [
      {
        title: "Payé sur les vraies ventes",
        text: "Pas de commission sur les clics. Seulement quand la boutique livre et que le client confirme.",
      },
      {
        title: "Commission garantie",
        text: "La boutique recharge son portefeuille avant. Ta commission est bloquée dès qu'elle confirme la commande.",
      },
      {
        title: "Retrait mobile money",
        text: "Pas besoin de compte bancaire. Ton argent arrive sur ton numéro, avec un historique clair.",
      },
      {
        title: "Boutiques notées",
        text: "Chaque boutique affiche son taux de commandes validées. Tu choisis avec qui travailler.",
      },
    ],
    exampleKicker: "Exemple",
    exampleTitle: "Combien je gagne ?",
    exampleText:
      "C'est la boutique qui fixe la commission. Elle est affichée avant que tu partages, et elle ne change plus une fois la commande passée.",
    examplePriceLabel: "Prix du produit",
    examplePrice: 10000,
    exampleRateLabel: "Commission fixée par la boutique",
    exampleRate: 10,
    exampleEarnLabel: "Tu gagnes",
    exampleNote: "La boutique paie en plus une petite part à la plateforme. Toi, tu ne paies jamais rien.",
    charterKicker: "Charte éthique",
    charterTitle: "Gagner proprement, ou pas du tout",
    charterLink: "Lire la charte complète",
    charter: [
      { strong: "Vrais produits", rest: ", décrits honnêtement." },
      { strong: "Aucune pyramide", rest: " : rien à gagner en recrutant." },
      { strong: "Pas de faux clics", rest: ", de faux avis ni de spam." },
      { strong: "Produits interdits", rest: " : jeux d'argent, faux médicaments, placements miracles." },
    ],
    ctaTitle: "Tes contacts valent plus que tu ne crois.",
    ctaText: "Inscris-toi avec ton numéro de téléphone. Pas de carte bancaire.",
    ctaButton: "Créer mon compte",
    footerLinks: [
      { href: "/charte", label: "Charte" },
      { href: "/conditions", label: "Conditions" },
      { href: "/confidentialite", label: "Confidentialité" },
      { href: "/contact", label: "Contact" },
    ],
  },
} as const;

export const t = fr;
