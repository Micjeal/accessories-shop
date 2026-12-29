-- Additive: store Cloudinary public_id for deletion; existing local images keep working.
ALTER TABLE "ProductImage" ADD COLUMN "publicId" TEXT;
