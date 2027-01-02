-- Additive migration: delivery zones, back-in-stock requests, MoMo proof fields
CREATE TABLE IF NOT EXISTS \"DeliveryZone\" (
  \"id\" TEXT NOT NULL,
  \"name\" TEXT NOT NULL,
  \"areas\" TEXT,
  \"fee\" INTEGER NOT NULL DEFAULT 0,
  \"isActive\" BOOLEAN NOT NULL DEFAULT true,
  \"sortOrder\" INTEGER NOT NULL DEFAULT 0,
  \"createdAt\" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \"updatedAt\" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT \"DeliveryZone_pkey\" PRIMARY KEY (\"id\")
);

CREATE TABLE IF NOT EXISTS \"BackInStockRequest\" (
  \"id\" TEXT NOT NULL,
  \"productId\" TEXT NOT NULL,
  \"variantId\" TEXT,
  \"email\" TEXT,
  \"phone\" TEXT,
  \"status\" TEXT NOT NULL DEFAULT 'PENDING',
  \"createdAt\" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \"notifiedAt\" TIMESTAMP(3),
  CONSTRAINT \"BackInStockRequest_pkey\" PRIMARY KEY (\"id\")
);
CREATE INDEX IF NOT EXISTS \"BackInStockRequest_productId_createdAt_idx\" ON \"BackInStockRequest\"(\"productId\", \"createdAt\");
CREATE INDEX IF NOT EXISTS \"BackInStockRequest_status_createdAt_idx\" ON \"BackInStockRequest\"(\"status\", \"createdAt\");

ALTER TABLE \"Order\" ADD COLUMN IF NOT EXISTS \"momoReference\" TEXT;
ALTER TABLE \"Order\" ADD COLUMN IF NOT EXISTS \"paymentProofNote\" TEXT;