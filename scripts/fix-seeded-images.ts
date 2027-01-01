import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const IMG = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&h=1200&fit=crop&auto=format&q=80`;

// Color-matched accessory/product photos (stable Unsplash IDs)
const COLOR_IMAGE: Record<string, string> = {
  black: IMG("1622560480605-d83c853bc5c3"),
  white: IMG("1523275335684-37898b6baf30"),
  brown: IMG("1627123424574-724758594e93"),
  tan: IMG("1594223274512-ad4803739b7c"),
  navy: IMG("1618354691373-d851c5c3a990"),
  blue: IMG("1523170335258-f5ed11844a49"),
  "sky blue": IMG("1515955656352-a1fa3ffcd111"),
  red: IMG("1548036328-c9fa89d128fa"),
  burgundy: IMG("1591561954557-26941169b49e"),
  pink: IMG("1529139574466-a303027c1d8b"),
  "rose gold": IMG("1611652022419-a9419f74343d"),
  green: IMG("1553062407-98eeb64c6a62"),
  olive: IMG("1544816155-12df9643f363"),
  mint: IMG("1611930022073-b7a4ba5fcccd"),
  yellow: IMG("1521369909029-2afed882baee"),
  orange: IMG("1572635196237-14b3f281503f"),
  purple: IMG("1599643478518-a784e5dc4c8f"),
  lavender: IMG("1602751584552-8ba73aad10e1"),
  gray: IMG("1505740420928-5e560c06d30e"),
  silver: IMG("1522312346375-d1a52e2b99b3"),
  gold: IMG("1535632066927-ab7c9ab60908"),
  beige: IMG("1591047139829-d91aecb6caea"),
  cream: IMG("1584917865442-de89df76afd3"),
  teal: IMG("1618354691373-d851c5c3a990"),
};

// Category-specific fallback images (product-appropriate)
const CATEGORY_IMAGES: Record<string, string[]> = {
  watches: [IMG("1524592094714-0f0654e20314"), IMG("1522312346375-d1a52e2b99b3"), IMG("1524805444758-089113d48a6d"), IMG("1533139502658-0198f920d8e8")],
  sunglasses: [IMG("1511499767150-a48a237f0083"), IMG("1572635196237-14b3f281503f"), IMG("1473496169904-658ba7c44d8a"), IMG("1508296695146-257a814070b4")],
  bags: [IMG("1553062407-98eeb64c6a62"), IMG("1548036328-c9fa89d128fa"), IMG("1594223274512-ad4803739b7c"), IMG("1584917865442-de89df76afd3")],
  "wallets-belts": [IMG("1627123424574-724758594e93"), IMG("1618354691373-d851c5c3a990"), IMG("1624222247344-550fb60583dc"), IMG("1606503825008-909a67e63c3d")],
  jewelry: [IMG("1599643478518-a784e5dc4c8f"), IMG("1535632066927-ab7c9ab60908"), IMG("1611652022419-a9419f74343d"), IMG("1602751584552-8ba73aad10e1")],
  "phone-accessories": [IMG("1601593346740-925612772716"), IMG("1603313011101-320f26a4f6f6"), IMG("1586953208448-b95a79798f07"), IMG("1592899677977-9c10ca588bbd")],
  chargers: [IMG("1583863788434-e58a36330cf0"), IMG("1609091839311-d5365f9ff1c5"), IMG("1615526675159-e248c3021d3f"), IMG("1585338107529-13afc5f02586")],
  audio: [IMG("1505740420928-5e560c06d30e"), IMG("1590658268037-6bf12165a8df"), IMG("1546435770-a3e426bf472b"), IMG("1583394838336-acd977736f90")],
  "laptop-bags": [IMG("1622560480605-d83c853bc5c3"), IMG("1553062407-98eeb64c6a62"), IMG("1581605405669-fcdf81165afa"), IMG("1548036328-c9fa89d128fa")],
  "hats-caps": [IMG("1534215754734-18e55d13e346"), IMG("1521369909029-2afed882baee"), IMG("1575428652377-a2d80e2277fc"), IMG("1588850561407-ed78c282e89b")],
  scarves: [IMG("1529139574466-a303027c1d8b"), IMG("1601924994987-69e26d50dc26"), IMG("1457545195570-67f207084966"), IMG("1520903920243-00d872a2d1c9")],
  "hair-accessories": [IMG("1522337360788-8b13dee7a37e"), IMG("1596462502278-27bfdc403348"), IMG("1620331311520-246422fd82f9"), IMG("1519699047748-de8e457a634e")],
  "perfume-fragrance": [IMG("1541643600914-78b084683601"), IMG("1523293182086-7651a899d37f"), IMG("1594035910387-fea47794261f"), IMG("1592945403244-b3fbafd7f539")],
  "beauty-accessories": [IMG("1522335789203-aabd1fc54bc9"), IMG("1596462502278-27bfdc403348"), IMG("1526045478516-99145907023c"), IMG("1631214540553-ff044a3ff1d4")],
  "smart-gadgets": [IMG("1544117519-31a4b719223d"), IMG("1579586337278-3befd40fd17a"), IMG("1518770660439-4636190af475"), IMG("1550009158-9ebf69173e03")],
  "power-banks": [IMG("1609592424109-dd4d14b4a1a6"), IMG("1585338107529-13afc5f02586"), IMG("1609091839311-d5365f9ff1c5"), IMG("1625842268584-8f3296236761")],
  "phone-stands-mounts": [IMG("1586953208448-b95a79798f07"), IMG("1601593346740-925612772716"), IMG("1616353071588-708dcff912e2"), IMG("1592899677977-9c10ca588bbd")],
};

function colorImage(color: string, categorySlug: string, index: number): string {
  const key = color.trim().toLowerCase();
  if (COLOR_IMAGE[key]) return COLOR_IMAGE[key];
  const cat = CATEGORY_IMAGES[categorySlug];
  if (cat && cat.length) return cat[index % cat.length];
  return IMG("1523275335684-37898b6baf30");
}

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, slug: true, category: { select: { slug: true } }, variants: { select: { color: true }, orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
  console.log(`Updating images for ${products.length} products...`);
  let updated = 0;
  for (const p of products) {
    const colors = Array.from(new Set(p.variants.map(v => v.color))).slice(0, 8);
    const fallback = CATEGORY_IMAGES[p.category.slug]?.[0] || IMG("1523275335684-37898b6baf30");
    const urls = (colors.length ? colors : ["Black"]).map((c, i) => colorImage(c, p.category.slug, i));
    const primary = urls[0] || fallback;

    await prisma.product.update({ where: { id: p.id }, data: { imageUrl: primary } });
    await prisma.productImage.deleteMany({ where: { productId: p.id } });
    await prisma.productImage.createMany({
      data: urls.map((url, i) => ({ productId: p.id, url, sortOrder: i, isPrimary: i === 0 })),
    });
    updated++;
    if (updated % 100 === 0) console.log(`  ...${updated}`);
  }
  console.log(JSON.stringify({ updated }));
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
