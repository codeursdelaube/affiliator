-- Connexion par Google ou par code email : le téléphone n'est plus l'identifiant de connexion.
-- Il est saisi sur /bienvenue (obligatoire pour un profil complet) et vérifié avant le premier retrait.

ALTER TABLE "Profile" ALTER COLUMN "phone" DROP NOT NULL;
ALTER TABLE "Profile" ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3);
ALTER TABLE "Profile" ADD COLUMN "email" TEXT;

-- Anciens profils sans numéro (marqueur provisoire de l'ancien trigger).
UPDATE "Profile" SET "phone" = NULL WHERE "phone" LIKE 'pending:%';
-- Les numéros déjà présents venaient de la connexion par SMS : ils sont vérifiés.
UPDATE "Profile" SET "phoneVerifiedAt" = "createdAt" WHERE "phone" IS NOT NULL;

-- Trigger de création du profil : email, nom et photo repris du compte Google s'ils existent.
DO $outer$
BEGIN
  IF to_regclass('auth.users') IS NULL THEN
    RAISE NOTICE 'Schéma auth absent : trigger de profil ignoré (base non Supabase).';
    RETURN;
  END IF;

  EXECUTE $fn$
    CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = ''
    AS $body$
    DECLARE
      v_phone text := CASE
        WHEN NEW.phone IS NULL OR NEW.phone = '' THEN NULL
        WHEN left(NEW.phone, 1) = '+' THEN NEW.phone
        ELSE '+' || NEW.phone
      END;
    BEGIN
      INSERT INTO public."Profile"
        (id, phone, "phoneVerifiedAt", email, "fullName", "avatarUrl", roles, status, "createdAt", "updatedAt")
      VALUES (
        NEW.id,
        v_phone,
        CASE WHEN v_phone IS NULL THEN NULL ELSE now() END,
        lower(NEW.email),
        left(coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), 80),
        NEW.raw_user_meta_data->>'avatar_url',
        ARRAY[]::public."Role"[],
        'ACTIVE',
        now(),
        now()
      )
      ON CONFLICT (id) DO NOTHING;
      RETURN NEW;
    END;
    $body$;
  $fn$;
END
$outer$;
