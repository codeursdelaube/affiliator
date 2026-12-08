-- Phase 8 : modération des produits, décision des litiges, journal d'audit.
ALTER TABLE "Product" ADD COLUMN "blockedAt" TIMESTAMP(3), ADD COLUMN "blockReason" TEXT;
ALTER TABLE "Dispute" ADD COLUMN "resolvedById" UUID, ADD COLUMN "resolvedAt" TIMESTAMP(3);
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
CREATE INDEX "Report_productId_idx" ON "Report"("productId");
