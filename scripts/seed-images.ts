import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const productImages: Record<string, string> = {
  "classic-leather-watch": "https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=1200&h=1200&fit=crop&auto=format&q=80",
  "minimalist-steel-watch": "https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?w=1200&h=1200&fit=crop&auto=format&q=80",
  "retro-round-sunglasses": "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=1200&h=1200&fit=crop&auto=format&q=80",
  "urban-laptop-backpack": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=1200&h=1200&fit=crop&auto=format&q=80",
  "canvas-everyday-tote": "https://images.unsplash.com/photo-1544816155-12df9643f363?w=1200&h=1200&fit=crop&auto=format&q=80",
  "slim-bifold-wallet": "https://images.unsplash.com/photo-1627123424574-724758594e93?w=1200&h=1200&fit=crop&auto=format&q=80",
  "beaded-statement-necklace": "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&h=1200&fit=crop&auto=format&q=80",
  "shockproof-phone-case": "https://images.unsplash.com/photo-1601593346740-925612772716?w=1200&h=1200&fit=crop&auto=format&q=80",
  "tempered-glass-screen-protector": "https://images.unsplash.com/photo-1512054502232-10a0a035d672?w=1200&h=1200&fit=crop&auto=format&q=80",
  "20w-fast-charger": "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=1200&h=1200&fit=crop&auto=format&q=80",
  "wireless-bluetooth-earbuds": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=1200&h=1200&fit=crop&auto=format&q=80",
  "over-ear-studio-headphones": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200&h=1200&fit=crop&auto=format&q=80",
};

const categoryImages: Record<string, string> = {
  "watches": "https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=1200&h=900&fit=crop&auto=format&q=80",
  "sunglasses": "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=1200&h=900&fit=crop&auto=format&q=80",
  "bags": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=1200&h=900&fit=crop&auto=format&q=80",
  "wallets-belts": "https://images.unsplash.com/photo-1627123424574-724758594e93?w=1200&h=900&fit=crop&auto=format&q=80",
  "jewelry": "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&h=900&fit=crop&auto=format&q=80",
  "phone-accessories": "https://images.unsplash.com/photo-1601593346740-925612772716?w=1200&h=900&fit=crop&auto=format&q=80",
  "chargers": "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=1200&h=900&fit=crop&auto=format&q=80",
  "audio": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200&h=900&fit=crop&auto=format&q=80",
};

async function main() {
  let p=0,c=0;
  for (const [slug, imageUrl] of Object.entries(productImages)) {
    const r = await prisma.product.updateMany({ where: { slug }, data: { imageUrl } });
    p += r.count;
    console.log(`product ${slug}: ${r.count}`);
  }
  for (const [slug, imageUrl] of Object.entries(categoryImages)) {
    const r = await prisma.category.updateMany({ where: { slug }, data: { imageUrl } });
    c += r.count;
    console.log(`category ${slug}: ${r.count}`);
  }
  console.log(JSON.stringify({ productsUpdated: p, categoriesUpdated: c }));
}
main().catch(e=>{ console.error(e); process.exit(1); }).finally(()=>prisma.$disconnect());
