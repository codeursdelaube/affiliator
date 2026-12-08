/**
 * Donne le rôle ADMIN à un compte existant (créé par une première connexion Google ou email).
 *
 * Un compte admin n'a pas besoin d'être boutique ou affilié : le script complète lui-même le profil
 * (nom, numéro de contact unique, charte) pour qu'il ne soit plus renvoyé vers /bienvenue.
 * Une ligne AuditLog garde la trace de l'attribution. Rejouable sans effet.
 *
 * npx tsx --conditions=react-server scripts/ops/grant-admin.mts <email> <+228…> "<Nom complet>"            (aperçu)
 * npx tsx --conditions=react-server scripts/ops/grant-admin.mts <email> <+228…> "<Nom complet>" --confirm  (exécute)
 */
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

const { db } = await import("../../src/server/db");

const args = process.argv.slice(2).filter((a) => a !== "--confirm");
const confirm = process.argv.includes("--confirm");
const [rawEmail, phone, fullName] = args;
if (!rawEmail || !phone || !fullName || !/^\+\d{8,15}$/.test(phone)) {
  console.error('Usage : grant-admin.mts <email> <+228XXXXXXXX> "<Nom complet>" [--confirm]');
  process.exit(1);
}
const email = rawEmail.toLowerCase();

const profile = await db.profile.findFirst({ where: { email } });
if (!profile) {
  console.error("Aucun compte pour cet email : connecte-toi d'abord une fois sur le site.");
  process.exit(1);
}
const phoneOwner = await db.profile.findUnique({ where: { phone }, select: { id: true } });
if (phoneOwner && phoneOwner.id !== profile.id) {
  console.error("Ce numéro est déjà lié à un autre compte : choisis-en un autre.");
  process.exit(1);
}

const roles = profile.roles.includes("ADMIN") ? profile.roles : [...profile.roles, "ADMIN" as const];
console.log({
  compte: profile.id,
  statut: profile.status,
  rôlesAvant: profile.roles,
  rôlesAprès: roles,
  nom: profile.fullName || fullName,
  numéro: profile.phone ?? phone,
});

if (!confirm) {
  console.log("Aperçu seulement : relance avec --confirm pour appliquer.");
  process.exit(0);
}

await db.$transaction(async (tx) => {
  await tx.profile.update({
    where: { id: profile.id },
    data: {
      roles,
      fullName: profile.fullName.trim() || fullName,
      phone: profile.phone ?? phone,
      charterAcceptedAt: profile.charterAcceptedAt ?? new Date(),
    },
  });
  if (!profile.roles.includes("ADMIN")) {
    await tx.auditLog.create({
      data: { actorId: profile.id, action: "admin.grant", target: `profile:${profile.id}`, data: { via: "scripts/ops/grant-admin.mts" } },
    });
  }
});
console.log("Rôle ADMIN attribué.");
await db.$disconnect();
