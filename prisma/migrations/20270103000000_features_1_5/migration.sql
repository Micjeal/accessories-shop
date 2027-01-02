-- Additive schema changes for Features 1-5 (auth hardening, customer notes,
-- catalog management, order fulfillment, CMS). No drops or data loss.

-- Category manual ordering
ALTER TABLE "Category" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "Category_sortOrder_name_idx" ON "Category"("sortOrder", "name");

-- Variant low-stock threshold (null = use default)
ALTER TABLE "ProductVariant" ADD COLUMN "lowStockThreshold" INTEGER;

-- Customer internal notes
CREATE TABLE "CustomerNote" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "authorId" TEXT,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CustomerNote_customerId_createdAt_idx" ON "CustomerNote"("customerId", "createdAt");
ALTER TABLE "CustomerNote" ADD CONSTRAINT "CustomerNote_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerNote" ADD CONSTRAINT "CustomerNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Login lockout / failed attempt tracking
ALTER TABLE "User" ADD COLUMN "failedLoginCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "loginLockedUntil" TIMESTAMP(3);

-- Order fulfillment / refund fields
ALTER TABLE "Order" ADD COLUMN "trackingNumber" TEXT;
ALTER TABLE "Order" ADD COLUMN "courier" TEXT;
ALTER TABLE "Order" ADD COLUMN "deliveryNote" TEXT;
ALTER TABLE "Order" ADD COLUMN "cancelReason" TEXT;
ALTER TABLE "Order" ADD COLUMN "refundAmount" INTEGER;
ALTER TABLE "Order" ADD COLUMN "refundedAt" TIMESTAMP(3);

-- Durable rate limiting
CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

-- Store settings: announcement scheduling + custom nav links
ALTER TABLE "StoreSettings" ADD COLUMN "announcementStartsAt" TIMESTAMP(3);
ALTER TABLE "StoreSettings" ADD COLUMN "announcementEndsAt" TIMESTAMP(3);
ALTER TABLE "StoreSettings" ADD COLUMN "navLinks" JSONB;
