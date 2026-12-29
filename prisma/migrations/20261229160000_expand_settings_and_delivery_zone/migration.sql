-- AlterTable: StoreSettings additive fields
ALTER TABLE "StoreSettings" ADD COLUMN "tagline" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "logoUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "faviconUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "address" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "openingHours" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "announcementActive" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StoreSettings" ADD COLUMN "deliveryKampalaFee" INTEGER;
ALTER TABLE "StoreSettings" ADD COLUMN "deliveryUpcountryFee" INTEGER;
ALTER TABLE "StoreSettings" ADD COLUMN "freeDeliveryThreshold" INTEGER;
ALTER TABLE "StoreSettings" ADD COLUMN "deliveryNote" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "estimatedDeliveryDays" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "codEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "StoreSettings" ADD COLUMN "mtnNumber" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "mtnName" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "airtelNumber" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "airtelName" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "bankDetails" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "paymentInstructions" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "facebookUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "instagramUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "tiktokUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "xUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "metaTitle" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "metaDescription" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "ogImageUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "returnsPolicy" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "privacyPolicy" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "termsPolicy" TEXT;

-- AlterTable: Order additive delivery zone snapshot
ALTER TABLE "Order" ADD COLUMN "deliveryZone" TEXT;
