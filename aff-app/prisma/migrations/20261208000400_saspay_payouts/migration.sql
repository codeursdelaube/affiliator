-- Phase 7 : SasPay (recharges, retraits) et vérification du numéro de retrait par SMS.

ALTER TABLE "Profile" ADD COLUMN "payoutPhoneVerifiedAt" TIMESTAMP(3);
ALTER TABLE "Profile" ADD COLUMN "payoutNetwork" TEXT;
-- Comptes du seed (numéros confirmés à la création) : le numéro de retrait identique est déjà vérifié.
UPDATE "Profile" SET "payoutPhoneVerifiedAt" = "phoneVerifiedAt"
  WHERE "payoutPhone" IS NOT NULL AND "payoutPhone" = "phone" AND "phoneVerifiedAt" IS NOT NULL;

ALTER TABLE "Payment" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'XOF';
ALTER TABLE "Payment" ADD COLUMN "providerTxId" TEXT;
ALTER TABLE "Payment" ADD COLUMN "checkoutUrl" TEXT;
ALTER TABLE "Payment" ADD COLUMN "failureReason" TEXT;
CREATE UNIQUE INDEX "Payment_providerTxId_key" ON "Payment"("providerTxId");
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");

-- Aucun retrait n'a encore été créé (phase 7) : les colonnes obligatoires peuvent être ajoutées sans défaut.
ALTER TABLE "Payout" ADD COLUMN "method" TEXT NOT NULL;
ALTER TABLE "Payout" ADD COLUMN "country" TEXT NOT NULL;
ALTER TABLE "Payout" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'XOF';
ALTER TABLE "Payout" ADD COLUMN "sentAt" TIMESTAMP(3);
CREATE INDEX "Payout_status_updatedAt_idx" ON "Payout"("status", "updatedAt");
-- Un seul retrait en cours par affilié, garanti par la base.
CREATE UNIQUE INDEX "payout_one_open_per_profile" ON "Payout"("profileId") WHERE status IN ('PENDING', 'PROCESSING');

CREATE TABLE "PhoneCode" (
    "id" TEXT NOT NULL,
    "profileId" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PhoneCode_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PhoneCode_profileId_createdAt_idx" ON "PhoneCode"("profileId", "createdAt");
ALTER TABLE "PhoneCode" ADD CONSTRAINT "PhoneCode_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PhoneCode" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON "PhoneCode" FROM anon, authenticated';
  END IF;
END $$;

-- Webhooks : un événement n'est traité qu'une fois (clé = événement + transaction + statut).
CREATE INDEX IF NOT EXISTS "WebhookEvent_processedAt_idx" ON "WebhookEvent"("processedAt");
