-- Performance indexes for the ~100k product catalog.
-- Composite indexes match the ORDER BY patterns used by the storefront
-- (isFeatured DESC, then name/createdAt), trigram GIN indexes accelerate
-- the ILIKE '%term%' search on name/description.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Category pages: WHERE categoryId AND isActive ORDER BY isFeatured DESC, name LIMIT 60
CREATE INDEX IF NOT EXISTS "Product_categoryId_isActive_isFeatured_name_idx"
  ON "Product" ("categoryId", "isActive", "isFeatured" DESC, "name");

-- Home/search default sort: WHERE isActive ORDER BY isFeatured DESC, name
CREATE INDEX IF NOT EXISTS "Product_isActive_isFeatured_name_idx"
  ON "Product" ("isActive", "isFeatured" DESC, "name");

-- Home page sort: WHERE isActive ORDER BY isFeatured DESC, createdAt DESC
CREATE INDEX IF NOT EXISTS "Product_isActive_isFeatured_createdAt_idx"
  ON "Product" ("isActive", "isFeatured" DESC, "createdAt" DESC);

-- Price filters / price sorts
CREATE INDEX IF NOT EXISTS "Product_isActive_price_idx"
  ON "Product" ("isActive", "price");

-- Search: name/description ILIKE '%query%'
CREATE INDEX IF NOT EXISTS "Product_name_trgm_idx"
  ON "Product" USING GIN ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Product_description_trgm_idx"
  ON "Product" USING GIN ("description" gin_trgm_ops);
