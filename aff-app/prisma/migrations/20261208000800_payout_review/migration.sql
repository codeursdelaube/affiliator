-- Validation admin des retraits et codes de vérification par WhatsApp.
ALTER TABLE "Payout" ADD COLUMN "reviewedById" UUID, ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "PhoneCode" ADD COLUMN "channel" TEXT NOT NULL DEFAULT 'sms';
CREATE INDEX "PhoneCode_phone_consumedAt_idx" ON "PhoneCode"("phone", "consumedAt");

-- Un seul retrait ouvert par affilié, y compris en attente de validation.
DROP INDEX "payout_one_open_per_profile";
CREATE UNIQUE INDEX "payout_one_open_per_profile" ON "Payout"("profileId")
  WHERE status IN ('AWAITING_REVIEW', 'PENDING', 'PROCESSING');
