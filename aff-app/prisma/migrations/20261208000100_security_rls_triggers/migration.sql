-- ============================================================================
-- Sécurité, intégrité du grand livre, profil automatique, paramètres par défaut.
-- Écrit à la main (Prisma ne gère ni RLS ni triggers). Portable : les blocs qui
-- dépendent de Supabase (schémas auth/storage) ne s'exécutent que s'ils existent,
-- ce qui permet aussi d'utiliser une base « shadow » ordinaire.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. RLS sur TOUTES les tables du schéma public, sans aucune politique.
--    Les rôles anon/authenticated (API REST Supabase) ne voient donc rien.
--    Prisma se connecte avec le rôle propriétaire des tables, qui contourne RLS.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Grand livre : les lignes et transactions sont immuables.
--    Une erreur se corrige par une transaction inverse (ADJUSTMENT).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ledger_forbid_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Grand livre : % interdit sur %, passez une écriture inverse', TG_OP, TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER ledger_line_immutable
  BEFORE UPDATE OR DELETE ON public."LedgerLine"
  FOR EACH ROW EXECUTE FUNCTION public.ledger_forbid_mutation();

CREATE TRIGGER ledger_transaction_immutable
  BEFORE UPDATE OR DELETE ON public."LedgerTransaction"
  FOR EACH ROW EXECUTE FUNCTION public.ledger_forbid_mutation();

-- Aucun solde négatif, sauf la contrepartie externe SasPay.
ALTER TABLE public."LedgerAccount"
  ADD CONSTRAINT ledger_account_balance_non_negative
  CHECK (kind = 'SASPAY_EXTERNAL' OR balance >= 0);

-- Une ligne a toujours un montant non nul.
ALTER TABLE public."LedgerLine"
  ADD CONSTRAINT ledger_line_amount_non_zero CHECK (amount <> 0);

-- Comptes plateforme (profileId NULL) : un seul compte par type.
-- (L'index unique (kind, profileId) ne suffit pas : NULL est distinct de NULL.)
CREATE UNIQUE INDEX ledger_account_platform_kind_unique
  ON public."LedgerAccount" (kind)
  WHERE "profileId" IS NULL;

-- Comptes personnels / plateforme cohérents avec leur type.
ALTER TABLE public."LedgerAccount"
  ADD CONSTRAINT ledger_account_owner_matches_kind
  CHECK (
    (kind IN ('PLATFORM_REVENUE', 'SASPAY_EXTERNAL') AND "profileId" IS NULL)
    OR (kind NOT IN ('PLATFORM_REVENUE', 'SASPAY_EXTERNAL') AND "profileId" IS NOT NULL)
  );

-- Autres garde-fous métier simples.
ALTER TABLE public."Product" ADD CONSTRAINT product_price_positive CHECK (price > 0);
ALTER TABLE public."Order" ADD CONSTRAINT order_quantity_positive CHECK (quantity > 0);
ALTER TABLE public."Order" ADD CONSTRAINT order_unit_price_positive CHECK ("unitPrice" > 0);
ALTER TABLE public."Payment" ADD CONSTRAINT payment_amount_positive CHECK (amount > 0);
ALTER TABLE public."Payout" ADD CONSTRAINT payout_amount_positive CHECK (amount > 0);
ALTER TABLE public."Commission" ADD CONSTRAINT commission_amounts_non_negative
  CHECK ("affiliateAmount" >= 0 AND "platformFee" >= 0);
ALTER TABLE public."AffiliateProgram" ADD CONSTRAINT program_value_valid
  CHECK (value > 0 AND (type = 'FIXED' OR value <= 100) AND "validationDays" >= 0);

-- Comptes plateforme créés d'emblée.
INSERT INTO public."LedgerAccount" (id, kind, "profileId", balance, "createdAt", "updatedAt")
VALUES
  ('platform_revenue', 'PLATFORM_REVENUE', NULL, 0, now(), now()),
  ('saspay_external', 'SASPAY_EXTERNAL', NULL, 0, now(), now())
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Paramètres par défaut (modifiables par l'administrateur).
-- ---------------------------------------------------------------------------
INSERT INTO public."Setting" (key, value, "createdAt", "updatedAt") VALUES
  ('platformRateBps', '1000', now(), now()),
  ('minTopup', '5000', now(), now()),
  ('minPayout', '2000', now(), now()),
  ('defaultValidationDays', '7', now(), now()),
  ('autoReceiveHours', '72', now(), now()),
  ('shopLowBalanceAlert', '2000', now(), now()),
  ('maxOrdersPerCustomerPerDay', '5', now(), now()),
  -- TODO: qui paie les frais SasPay (à confirmer avec SasPay) : "PLATFORM" | "SHOP" | "AFFILIATE"
  ('saspayFeesPaidBy', '"PLATFORM"', now(), now())
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Supabase : création du Profile à l'inscription (auth.users).
--    Le profil est complété ensuite sur /bienvenue (nom, rôles…).
-- ---------------------------------------------------------------------------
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
    BEGIN
      INSERT INTO public."Profile" (id, phone, "fullName", roles, status, "createdAt", "updatedAt")
      VALUES (
        NEW.id,
        CASE
          WHEN NEW.phone IS NULL OR NEW.phone = '' THEN 'pending:' || NEW.id::text
          WHEN left(NEW.phone, 1) = '+' THEN NEW.phone
          ELSE '+' || NEW.phone
        END,
        '',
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

  EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users';
  EXECUTE 'CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
           FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user()';
END
$outer$;

-- ---------------------------------------------------------------------------
-- 5. Supabase Storage : buckets publics en lecture (images servies aux pages
--    publiques). Les écritures passent par le serveur avec la clé service role.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NULL THEN
    RAISE NOTICE 'Schéma storage absent : buckets ignorés (base non Supabase).';
    RETURN;
  END IF;

  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES
    ('product-images', 'product-images', true, 2097152, ARRAY['image/webp', 'image/jpeg', 'image/png']),
    ('shop-logos', 'shop-logos', true, 1048576, ARRAY['image/webp', 'image/jpeg', 'image/png'])
  ON CONFLICT (id) DO NOTHING;
END $$;
