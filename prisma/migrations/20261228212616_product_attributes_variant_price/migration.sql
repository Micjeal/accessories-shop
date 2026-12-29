/*
  Warnings:

  - Added the required column `price` to the `ProductVariant` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "attributes" JSONB;

-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "price" INTEGER NOT NULL;
