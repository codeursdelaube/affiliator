/**
 * Données de démonstration : utilisées par le seed (prisma/seed.ts)
 * et par la vitrine statique de la page d'accueil tant que la base n'est pas branchée.
 * Numéros fictifs (+225 07 00 00 00 xx). Images libres de droits (Unsplash), sans marque visible.
 */
import type { CategorySlug } from "@/config/settings";

export type DemoShop = {
  slug: string;
  name: string;
  description: string;
  city: string;
  whatsapp: string;
  ownerPhone: string;
  ownerName: string;
  verified: boolean;
  program: { type: "PERCENT" | "FIXED"; value: number; requiresApproval: boolean };
};

export type DemoProduct = {
  id: string;
  shopSlug: string;
  title: string;
  description: string;
  price: number;
  category: CategorySlug;
  image: string;
  badge?: string;
};

export const DEMO_SHOPS: DemoShop[] = [
  {
    slug: "akwaba-style",
    name: "Akwaba Style",
    description: "Vêtements, sacs et accessoires tendance, livrés à Abidjan.",
    city: "Abidjan, Cocody",
    whatsapp: "+2250700000011",
    ownerPhone: "+2250700000011",
    ownerName: "Aïcha Koné",
    verified: true,
    program: { type: "PERCENT", value: 12, requiresApproval: false },
  },
  {
    slug: "tech-express",
    name: "Tech Express",
    description: "Téléphones, casques et objets connectés garantis 6 mois.",
    city: "Abidjan, Plateau",
    whatsapp: "+2250700000012",
    ownerPhone: "+2250700000012",
    ownerName: "Yao Kouassi",
    verified: false,
    program: { type: "FIXED", value: 2500, requiresApproval: true },
  },
];

export const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: "demo_tshirt",
    shopSlug: "akwaba-style",
    title: "T-shirt coton bio blanc",
    description: "Coupe droite, 100 % coton, tailles S à XXL.",
    price: 6500,
    category: "mode",
    image: "/images/products/tshirt.webp",
  },
  {
    id: "demo_sac",
    shopSlug: "akwaba-style",
    title: "Sac en osier et cuir",
    description: "Tressé à la main, anse en cuir, idéal pour l'été.",
    price: 18000,
    category: "accessoires",
    image: "/images/products/sac-osier.webp",
    badge: "Nouveau",
  },
  {
    id: "demo_baskets",
    shopSlug: "akwaba-style",
    title: "Baskets légères colorées",
    description: "Semelle souple, du 36 au 45.",
    price: 22000,
    category: "chaussures",
    image: "/images/products/baskets.webp",
    badge: "-15 %",
  },
  {
    id: "demo_lunettes",
    shopSlug: "akwaba-style",
    title: "Lunettes de soleil noires",
    description: "Protection UV400, étui offert.",
    price: 7500,
    category: "accessoires",
    image: "/images/products/lunettes.webp",
  },
  {
    id: "demo_creme",
    shopSlug: "akwaba-style",
    title: "Crème hydratante karité",
    description: "Beurre de karité local, peaux sèches, 150 ml.",
    price: 4500,
    category: "beaute",
    image: "/images/products/creme.webp",
  },
  {
    id: "demo_casque",
    shopSlug: "tech-express",
    title: "Casque sans fil Bluetooth",
    description: "30 h d'autonomie, réduction de bruit, pliable.",
    price: 25000,
    category: "electronique",
    image: "/images/products/casque.webp",
    badge: "Top ventes",
  },
  {
    id: "demo_montre",
    shopSlug: "tech-express",
    title: "Montre connectée sport",
    description: "Cardio, podomètre, notifications WhatsApp.",
    price: 15000,
    category: "accessoires",
    image: "/images/products/montre.webp",
  },
  {
    id: "demo_smartphone",
    shopSlug: "tech-express",
    title: "Smartphone 128 Go reconditionné",
    description: "Grade A, batterie neuve, garantie 6 mois.",
    price: 95000,
    category: "telephones",
    image: "/images/products/smartphone.webp",
  },
  {
    id: "demo_photo",
    shopSlug: "tech-express",
    title: "Appareil photo instantané",
    description: "Tirages immédiats, flash intégré, 10 films offerts.",
    price: 45000,
    category: "electronique",
    image: "/images/products/appareil-photo.webp",
    badge: "Nouveau",
  },
];

export const DEMO_AFFILIATES = [
  { phone: "+2250700000021", fullName: "Koffi Mensah", city: "Abidjan, Yopougon", promoCode: "KOFFI10" },
  { phone: "+2250700000022", fullName: "Awa Traoré", city: "Bouaké", promoCode: "AWA10" },
  { phone: "+2250700000023", fullName: "Junior Bamba", city: "Abidjan, Abobo", promoCode: "JUNIOR10" },
] as const;

export const DEMO_ADMIN = { phone: "+2250700000001", fullName: "Admin Affiliator" } as const;

/** Commission affichée à l'affilié pour un produit (estimation, quantité 1). */
export function demoCommissionFor(product: DemoProduct): number {
  const shop = DEMO_SHOPS.find((s) => s.slug === product.shopSlug);
  if (!shop) return 0;
  return shop.program.type === "PERCENT"
    ? Math.floor((product.price * shop.program.value) / 100)
    : shop.program.value;
}
