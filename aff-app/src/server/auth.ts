import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Profile, Role } from "@/generated/prisma/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { homeForRoles, isProfileComplete } from "@/lib/profile-rules";
import { db } from "@/server/db";

/**
 * Couche d'accès à la session (Data Access Layer).
 * Toute page protégée et toute Server Action passent par ces fonctions : utilisateur, rôle, statut.
 * Lecture de cookies ⇒ à appeler sous <Suspense> (cacheComponents).
 */

/** Id de l'utilisateur Supabase connecté (JWT vérifié), ou null. */
export const getAuthUserId = cache(async (): Promise<string | null> => {
  // La vérification du jeton lit l'heure courante : à faire au moment de la requête, jamais au prérendu.
  await io();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub;
});

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const userId = await getAuthUserId();
  if (!userId) return null;
  return db.profile.findUnique({ where: { id: userId } });
});

/** Utilisateur connecté et actif (profil éventuellement incomplet). */
export async function requireSession(next?: string): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect(next ? `/connexion?next=${encodeURIComponent(next)}` : "/connexion");
  if (profile.status !== "ACTIVE") redirect("/connexion?erreur=suspendu");
  return profile;
}

/** Utilisateur connecté, actif, au profil complet. */
export async function requireProfile(next?: string): Promise<Profile> {
  const profile = await requireSession(next);
  if (!isProfileComplete(profile)) redirect("/bienvenue");
  return profile;
}

/** Utilisateur au profil complet qui possède le rôle ; sinon renvoyé vers son espace. */
export async function requireRole(role: Role, next?: string): Promise<Profile> {
  const profile = await requireProfile(next);
  if (!profile.roles.includes(role)) redirect(homeForRoles(profile.roles));
  return profile;
}
