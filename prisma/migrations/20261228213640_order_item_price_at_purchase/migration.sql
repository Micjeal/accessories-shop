-- Rename the order item price column to the clearer priceAtPurchase name.
-- RENAME keeps any existing data (the table was empty when this was created).
ALTER TABLE "OrderItem" RENAME COLUMN "unitPrice" TO "priceAtPurchase";
