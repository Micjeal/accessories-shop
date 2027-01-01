import fs from "fs";
import path from "path";

const OUT = path.join(process.cwd(), "seed-sql");
fs.mkdirSync(OUT, { recursive: true });

const IMG = (id) => `https://images.unsplash.com/photo-${id}?w=1200&h=1200&fit=crop&auto=format&q=80`;
const CATIMG = (id) => `https://images.unsplash.com/photo-${id}?w=1200&h=900&fit=crop&auto=format&q=80`;

const CATEGORIES = [
  { name: "Watches", slug: "watches", image: CATIMG("1524592094714-0f0654e20314"), kinds: ["Leather Watch","Steel Watch","Chronograph Watch","Minimal Watch","Sport Watch"], images: ["1524592094714-0f0654e20314","1522312346375-d1a52e2b99b3","1524805444758-089113d48a6d","1533139502658-0198f920d8e8","1508057198894-247b23fe5ade"] },
  { name: "Sunglasses", slug: "sunglasses", image: CATIMG("1511499767150-a48a237f0083"), kinds: ["Round Sunglasses","Square Sunglasses","Aviator Sunglasses","Cat Eye Sunglasses","Sport Sunglasses"], images: ["1511499767150-a48a237f0083","1572635196237-14b3f281503f","1473496169904-658ba7c44d8a","1508296695146-257a814070b4","1621333100576-87edb2b4e8a1"] },
  { name: "Bags", slug: "bags", image: CATIMG("1553062407-98eeb64c6a62"), kinds: ["Backpack","Tote Bag","Crossbody Bag","Duffel Bag","Shoulder Bag"], images: ["1553062407-98eeb64c6a62","1548036328-c9fa89d128fa","1594223274512-ad4803739b7c","1591561954557-26941169b49e","1584917865442-de89df76afd3"] },
  { name: "Wallets & Belts", slug: "wallets-belts", image: CATIMG("1627123424574-724758594e93"), kinds: ["Bifold Wallet","Card Holder","Leather Belt","Travel Wallet","Zip Wallet"], images: ["1627123424574-724758594e93","1618354691373-d851c5c3a990","1624222247344-550fb60583dc","1606503825008-909a67e63c3d","1553062407-98eeb64c6ab0"] },
  { name: "Jewelry", slug: "jewelry", image: CATIMG("1599643478518-a784e5dc4c8f"), kinds: ["Necklace","Bracelet","Earrings","Ring Set","Anklet"], images: ["1599643478518-a784e5dc4c8f","1535632066927-ab7c9ab60908","1611652022419-a9419f74343d","1602751584552-8ba73aad10e1","1515562141207-7a88fb7ce338"] },
  { name: "Phone Accessories", slug: "phone-accessories", image: CATIMG("1601593346740-925612772716"), kinds: ["Phone Case","Phone Grip","Charging Cable","Phone Stand","Screen Protector"], images: ["1601593346740-925612772716","1603313011101-320f26a4f6f6","1586953208448-b95a79798f07","1592899677977-9c10ca588bbd","1609692814858-f7c8a3ee8eaf"] },
  { name: "Chargers", slug: "chargers", image: CATIMG("1583863788434-e58a36330cf0"), kinds: ["Fast Charger","Car Charger","Wireless Charger","Charging Cable","Power Adapter"], images: ["1583863788434-e58a36330cf0","1609091839311-d5365f9ff1c5","1615526675159-e248c3021d3f","1585338107529-13afc5f02586","1625842268584-8f3296236761"] },
  { name: "Audio", slug: "audio", image: CATIMG("1505740420928-5e560c06d30e"), kinds: ["Headphones","Earbuds","Speaker","Neckband","Microphone"], images: ["1505740420928-5e560c06d30e","1590658268037-6bf12165a8df","1546435770-a3e426bf472b","1608043152269-423dbba4e7e1","1583394838336-acd977736f90"] },
];
while (CATEGORIES.length < 50) {
  const base = CATEGORIES[CATEGORIES.length % 8];
  const n = CATEGORIES.length + 1;
  CATEGORIES.push({ ...base, name: `${base.name} Collection ${n}`, slug: `${base.slug}-collection-${n}`, kinds: base.kinds, images: base.images, image: base.image });
}
const CATS = CATEGORIES.slice(0, 50);
const COLORS = ["Black","White","Brown","Tan","Navy","Blue","Sky Blue","Red","Burgundy","Pink","Rose Gold","Green","Olive","Mint","Yellow","Orange","Purple","Lavender","Gray","Silver","Gold","Beige","Cream","Teal"];
const SIZES = ["Standard","Small","Medium","Large"];
const COLOR_IMAGE = {
  "Black":"1622560480605-d83c853bc5c3","White":"1523275335684-37898b6baf30","Brown":"1627123424574-724758594e93","Tan":"1594223274512-ad4803739b7c","Navy":"1618354691373-d851c5c3a990","Blue":"1523170335258-f5ed11844a49","Sky Blue":"1515955656352-a1fa3ffcd111","Red":"1548036328-c9fa89d128fa","Burgundy":"1591561954557-26941169b49e","Pink":"1529139574466-a303027c1d8b","Rose Gold":"1611652022419-a9419f74343d","Green":"1553062407-98eeb64c6a62","Olive":"1544816155-12df9643f363","Mint":"1611930022073-b7a4ba5fcccd","Yellow":"1521369909029-2afed882baee","Orange":"1572635196237-14b3f281503f","Purple":"1599643478518-a784e5dc4c8f","Lavender":"1602751584552-8ba73aad10e1","Gray":"1505740420928-5e560c06d30e","Silver":"1522312346375-d1a52e2b99b3","Gold":"1535632066927-ab7c9ab60908","Beige":"1591047139829-d91aecb6caea","Cream":"1584917865442-de89df76afd3","Teal":"1618354691373-d851c5c3a990"
};
const pick = (arr,i)=>arr[i%arr.length];
const slugify = (s)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
const esc = (s)=>String(s).replace(/'/g,"''");
const now = "NOW()";
const money = (n)=>Math.max(1000, Math.floor(n));

function catId(i){ return `seedcat${String(i+1).padStart(4,'0')}`; }
function prodId(i){ return `seedprod${String(i+1).padStart(6,'0')}`; }
function imgId(p, i){ return `seedimg${String(p+1).padStart(6,'0')}${i}`; }
function varId(p, i){ return `seedvar${String(p+1).padStart(6,'0')}${i}`; }

const TOTAL_PRODUCTS = 100000;
const PER_CAT = TOTAL_PRODUCTS / CATS.length; // 2000

let out = [];
let fileIndex = 1;
const flush = () => {
  if (!out.length) return;
  fs.writeFileSync(path.join(OUT, `seed-${String(fileIndex).padStart(3,'0')}.sql`), out.join('\n'));
  console.log(`wrote seed-${String(fileIndex).padStart(3,'0')}.sql`);
  fileIndex++; out=[];
};

out.push('BEGIN;');
for (const [i,cat] of CATS.entries()) {
  out.push(`INSERT INTO "Category" ("id","name","slug","description","imageUrl","createdAt","updatedAt") VALUES ('${catId(i)}','${esc(cat.name)}','${esc(cat.slug)}','${esc(cat.name + " collection in Kampala, Uganda.")}','${esc(cat.image)}',${now},${now}) ON CONFLICT ("slug") DO UPDATE SET "name"=EXCLUDED."name","description"=EXCLUDED."description","imageUrl"=EXCLUDED."imageUrl","updatedAt"=${now};`);
}
out.push('COMMIT;');
flush();

let pIndex = 0;
for (let ci=0; ci<CATS.length; ci++) {
  const cat = CATS[ci];
  for (let i=0; i<PER_CAT; i++) {
    if (pIndex % 5000 === 0) { if (out.length) { out.push('COMMIT;'); flush(); } out.push('BEGIN;'); }
    const kind = pick(cat.kinds, i);
    const colorA = pick(COLORS, ci + i);
    const name = `${kind} ${colorA} Edition ${i+1}`;
    const slug = `${cat.slug}-${slugify(kind)}-${String(i+1).padStart(4,'0')}`;
    const basePrice = money(25000 + ((ci*7 + i*3) % 40) * 5000);
    const compareAt = (i % 4 === 0) ? basePrice + 15000 : null;
    const imageId = COLOR_IMAGE[colorA] || cat.images[i % cat.images.length];
    const imageUrl = IMG(imageId);
    const pid = prodId(pIndex);
    const desc = `${name}. Quality ${kind.toLowerCase()} from our ${cat.name.toLowerCase()} collection, available in multiple colors and sizes.`;
    out.push(`INSERT INTO "Product" ("id","name","slug","description","price","compareAtPrice","imageUrl","attributes","isActive","isFeatured","categoryId","createdAt","updatedAt") VALUES ('${pid}','${esc(name)}','${esc(slug)}','${esc(desc)}',${basePrice},${compareAt===null?'NULL':compareAt},'${esc(imageUrl)}',NULL,true,${i<2?'true':'false'},'${catId(ci)}',${now},${now}) ON CONFLICT ("slug") DO NOTHING;`);

    // 4 color variants + 4 images (color-matched)
    for (let v=0; v<4; v++) {
      const color = pick(COLORS, ci + i + v*7);
      const size = pick(SIZES, v + i);
      const sku = `AS-${cat.slug.slice(0,3).toUpperCase()}-${String(ci+1).padStart(2,'0')}-${String(i+1).padStart(4,'0')}-${v+1}`;
      const vPrice = money(basePrice + v*5000);
      const stock = 3 + ((ci + i + v) % 18);
      const vid = varId(pIndex, v+1);
      out.push(`INSERT INTO "ProductVariant" ("id","productId","color","size","sku","price","stock","isActive","createdAt","updatedAt") VALUES ('${vid}','${pid}','${esc(color)}','${esc(size)}','${esc(sku)}',${vPrice},${stock},true,${now},${now}) ON CONFLICT ("productId","color","size") DO NOTHING;`);
      const cimg = COLOR_IMAGE[color] || imageId;
      out.push(`INSERT INTO "ProductImage" ("id","productId","url","publicId","sortOrder","isPrimary","createdAt","updatedAt") VALUES ('${imgId(pIndex, v+1)}','${pid}','${esc(IMG(cimg))}',NULL,${v},${v===0?'true':'false'},${now},${now}) ON CONFLICT ("id") DO NOTHING;`);
    }
    pIndex++;
  }
}
if (out.length) { out.push('COMMIT;'); flush(); }

// README
fs.writeFileSync(path.join(OUT, 'README.txt'), `Neon SQL seed (100000 products)
Files: seed-001.sql ... (chunked). Run in order in Neon SQL Editor or psql.
Each chunk is wrapped in BEGIN/COMMIT.
Deterministic IDs/slugs/SKUs: safe to rerun (ON CONFLICT DO NOTHING / DO UPDATE for categories).
Creates 50 categories, 100000 products, 400000 variants, 400000 product images.
No deletes. No existing data removed.
`);
console.log('done');
