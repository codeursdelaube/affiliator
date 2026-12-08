import "server-only";
import type { User } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { homeForRoles, isProfileComplete, safeNext } from "@/lib/profile-rules";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db } from "@/server/db";

export type SignInIntent = { next?: string | null; role?: string | null };

const ROLE_PARAM = /^(affilie|boutique)$/;

/**
 * Adresse de retour après Google ou le lien email (/auth/callback), avec la page visée.
 * Toujours au moins un paramètre (`via`) : le modèle d'email y ajoute `&token_hash=…`.
 */
export function authCallbackUrl(via: "google" | "email", intent: SignInIntent): string {
  const url = new URL("/auth/callback", env().NEXT_PUBLIC_APP_URL);
  url.searchParams.set("via", via);
  const next = safeNext(intent.next);
  if (next) url.searchParams.set("next", next);
  if (intent.role && ROLE_PARAM.test(intent.role)) url.searchParams.set("role", intent.role);
  return url.toString();
}

/**
 * Après une connexion réussie : crée le profil s'il manque (filet du trigger SQL), recopie l'email,
 * refuse un compte suspendu, puis renvoie la page d'arrivée (/bienvenue si le profil est incomplet).
 */
export async function landingAfterSignIn(user: User, intent: SignInIntent): Promise<string> {
  const email = user.email?.toLowerCase() || null;
  let profile = await db.profile.findUnique({ where: { id: user.id } });
  if (!profile) {
    profile = await db.profile.create({ data: { id: user.id, email, fullName: "", roles: [] } });
  } else if (email && profile.email !== email) {
    profile = await db.profile.update({ where: { id: user.id }, data: { email } });
  }

  if (profile.status !== "ACTIVE") {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return "/connexion?erreur=suspendu";
  }

  const role = intent.role && ROLE_PARAM.test(intent.role) ? intent.role : null;
  if (!isProfileComplete(profile)) return role ? `/bienvenue?role=${role}` : "/bienvenue";
  return safeNext(intent.next) ?? homeForRoles(profile.roles);
}
