-- Un litige peut être ouvert par le client depuis son lien de confirmation (il n'a pas de compte).
ALTER TABLE "Dispute" ALTER COLUMN "openedById" DROP NOT NULL;
CREATE INDEX IF NOT EXISTS "Dispute_orderId_idx" ON "Dispute" ("orderId");
