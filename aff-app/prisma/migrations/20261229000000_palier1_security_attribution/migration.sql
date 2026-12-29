-- Migration additive sans coupure (production) :
-- 1. Motif d'annulation optionnel sur Order
ALTER TABLE "Order" ADD COLUMN "cancelReason" TEXT;

-- 2. Liaison durable numéro client ↔ affilié par boutique (30 jours)
CREATE TABLE "AffiliatePhoneBinding" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "affiliateId" UUID NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AffiliatePhoneBinding_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AffiliatePhoneBinding_shopId_customerPhone_key" ON "AffiliatePhoneBinding"("shopId", "customerPhone");
CREATE INDEX "AffiliatePhoneBinding_affiliateId_idx" ON "AffiliatePhoneBinding"("affiliateId");
CREATE INDEX "AffiliatePhoneBinding_expiresAt_idx" ON "AffiliatePhoneBinding"("expiresAt");

-- 3. Journal des transitions de statut d'une commande
CREATE TABLE "OrderEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "actorRole" TEXT NOT NULL,
    "actorId" UUID,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");

ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS activé sans politique publique (accès serveur via Prisma uniquement)
ALTER TABLE "AffiliatePhoneBinding" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderEvent" ENABLE ROW LEVEL SECURITY;
