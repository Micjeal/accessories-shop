import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

type CatDef = { name: string; slug: string; description: string; image: string; kinds: string[]; images: string[] };

const IMG = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&h=1200&fit=crop&auto=format&q=80`;
const CATIMG = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&h=900&fit=crop&auto=format&q=80`;

const CATEGORIES: CatDef[] = [
  { name: "Watches", slug: "watches", description: "Classic and modern watches for everyday style.", image: CATIMG("1524592094714-0f0654e20314"), kinds: ["Leather Watch","Steel Watch","Chronograph Watch","Minimal Watch","Sport Watch"], images: ["1524592094714-0f0654e20314","1522312346375-d1a52e2b99b3","1524805444758-089113d48a6d","1533139502658-0198f920d8e8","1508057198894-247b23fe5ade"] },
  { name: "Sunglasses", slug: "sunglasses", description: "Sunglasses for sun, travel, and city life.", image: CATIMG("1511499767150-a48a237f0083"), kinds: ["Round Sunglasses","Square Sunglasses","Aviator Sunglasses","Cat Eye Sunglasses","Sport Sunglasses"], images: ["1511499767150-a48a237f0083","1572635196237-14b3f281503f","1473496169904-658ba7c44d8a","1508296695146-257a814070b4","1621333100576-87edb2b4e8a1"] },
  { name: "Bags", slug: "bags", description: "Bags for work, travel, and daily carry.", image: CATIMG("1553062407-98eeb64c6a62"), kinds: ["Backpack","Tote Bag","Crossbody Bag","Duffel Bag","Shoulder Bag"], images: ["1553062407-98eeb64c6a62","1548036328-c9fa89d128fa","1594223274512-ad4803739b7c","1591561954557-26941169b49e","1584917865442-de89df76afd3"] },
  { name: "Wallets & Belts", slug: "wallets-belts", description: "Wallets and belts made for daily use.", image: CATIMG("1627123424574-724758594e93"), kinds: ["Bifold Wallet","Card Holder","Leather Belt","Travel Wallet","Zip Wallet"], images: ["1627123424574-724758594e93","1618354691373-d851c5c3a990","1553062407-98eeb64c6ab0","1606503825008-909a67e63c3d","1624222247344-550fb60583dc"] },
  { name: "Jewelry", slug: "jewelry", description: "Jewelry pieces for every outfit.", image: CATIMG("1599643478518-a784e5dc4c8f"), kinds: ["Necklace","Bracelet","Earrings","Ring Set","Anklet"], images: ["1599643478518-a784e5dc4c8f","1535632066927-ab7c9ab60908","1611652022419-a9419f74343d","1602751584552-8ba73aad10e1","1515562141207-7a88fb7ce338"] },
  { name: "Phone Accessories", slug: "phone-accessories", description: "Everyday phone essentials and protection.", image: CATIMG("1601593346740-925612772716"), kinds: ["Phone Case","Phone Grip","Charging Cable","Phone Stand","Screen Protector"], images: ["1601593346740-925612772716","1603313011101-320f26a4f6f6","1586953208448-b95a79798f07","1592899677977-9c10ca588bbd","1609692814858-f7c8a3ee8eaf"] },
  { name: "Chargers", slug: "chargers", description: "Chargers and power accessories.", image: CATIMG("1583863788434-e58a36330cf0"), kinds: ["Fast Charger","Car Charger","Wireless Charger","Charging Cable","Power Adapter"], images: ["1583863788434-e58a36330cf0","1609091839311-d5365f9ff1c5","1615526675159-e248c3021d3f","1585338107529-13afc5f02586","1625842268584-8f3296236761"] },
  { name: "Audio", slug: "audio", description: "Audio gear for music and calls.", image: CATIMG("1505740420928-5e560c06d30e"), kinds: ["Headphones","Earbuds","Speaker","Neckband","Microphone"], images: ["1505740420928-5e560c06d30e","1590658268037-6bf12165a8df","1546435770-a3e426bf472b","1608043152269-423dbba4e7e1","1583394838336-acd977736f90"] },
  { name: "Laptop Bags", slug: "laptop-bags", description: "Protective laptop bags for work and school.", image: CATIMG("1622560480605-d83c853bc5c3"), kinds: ["Laptop Backpack","Laptop Sleeve","Messenger Bag","Briefcase","Laptop Tote"], images: ["1622560480605-d83c853bc5c3","1553062407-98eeb64c6a62","1581605405669-fcdf81165afa","1527864550417-7fd91fc51a46","1548036328-c9fa89d128fa"] },
  { name: "Travel Accessories", slug: "travel-accessories", description: "Travel essentials for easy movement.", image: CATIMG("1488646953014-85cb44e25828"), kinds: ["Travel Pouch","Luggage Tag","Passport Cover","Packing Cube","Travel Organizer"], images: ["1488646953014-85cb44e25828","1553531384-cc64ac80f931","1565026057447-bc90a3dceb87","1581553680321-4fffae59fccd","1527631746610-bca00a040d60"] },
  { name: "Hats & Caps", slug: "hats-caps", description: "Caps and hats for sunny Kampala days.", image: CATIMG("1534215754734-18e55d13e346"), kinds: ["Baseball Cap","Bucket Hat","Sun Hat","Beanie","Fedora"], images: ["1534215754734-18e55d13e346","1521369909029-2afed882baee","1514327605112-b887c0e61c0a","1575428652377-a2d80e2277fc","1588850561407-ed78c282e89b"] },
  { name: "Scarves", slug: "scarves", description: "Light scarves for style and comfort.", image: CATIMG("1529139574466-a303027c1d8b"), kinds: ["Silk Scarf","Cotton Scarf","Printed Scarf","Wrap Scarf","Neck Scarf"], images: ["1529139574466-a303027c1d8b","1601924994987-69e26d50dc26","1520903920243-00d872a2d1c9","1457545195570-67f207084966","1516762689617-e1cffcef479d"] },
  { name: "Hair Accessories", slug: "hair-accessories", description: "Hair clips, bands, and styling accessories.", image: CATIMG("1522337360788-8b13dee7a37e"), kinds: ["Hair Clip","Headband","Scrunchie","Hair Pin Set","Hair Band"], images: ["1522337360788-8b13dee7a37e","1596462502278-27bfdc403348","1620331311520-246422fd82f9","1519699047748-de8e457a634e","1487412947147-5cebf100ffc2"] },
  { name: "Perfume & Fragrance", slug: "perfume-fragrance", description: "Fragrance picks for every mood.", image: CATIMG("1541643600914-78b084683601"), kinds: ["Eau de Parfum","Body Mist","Mini Perfume","Travel Perfume","Perfume Gift Set"], images: ["1541643600914-78b084683601","1523293182086-7651a899d37f","1594035910387-fea47794261f","1592945403244-b3fbafd7f539","1563170351-be82bc888aa4"] },
  { name: "Beauty Accessories", slug: "beauty-accessories", description: "Beauty tools and accessories.", image: CATIMG("1522335789203-aabd1fc54bc9"), kinds: ["Makeup Bag","Brush Set","Mirror","Beauty Organizer","Cosmetic Pouch"], images: ["1522335789203-aabd1fc54bc9","1596462502278-27bfdc403348","1512496015851-a90fb38ba796","1526045478516-99145907023c","1631214540553-ff044a3ff1d4"] },
  { name: "Smart Gadgets", slug: "smart-gadgets", description: "Smart everyday gadgets and accessories.", image: CATIMG("1518770660439-4636190af475"), kinds: ["Smart Watch","Fitness Band","Tracker","Smart Plug","Smart Light"], images: ["1518770660439-4636190af475","1544117519-31a4b719223d","1579586337278-3befd40fd17a","1434494878577-86c23bcb06b9","1550009158-9ebf69173e03"] },
  { name: "Camera Accessories", slug: "camera-accessories", description: "Accessories for photo and video.", image: CATIMG("1516035069371-29a1b244cc32"), kinds: ["Tripod","Camera Bag","Lens Pouch","Ring Light","Phone Mount"], images: ["1516035069371-29a1b244cc32","1502920917128-1aa500764cbd","1526170375885-4d8ecf77b99f","1617005082133-548c4dd27f35","1581591524425-c7e0978865fc"] },
  { name: "Gaming Accessories", slug: "gaming-accessories", description: "Gaming accessories for play and comfort.", image: CATIMG("1542751371-adc38448a05e"), kinds: ["Game Controller","Gaming Mouse","Headset Stand","Controller Grip","Gaming Mat"], images: ["1542751371-adc38448a05e","1593305841991-05c297ba4575","1538481199705-c710c4e965fc","1605901309584-818e25960a8f","1612287230202-1ff1d85d1bdf"] },
  { name: "Office Accessories", slug: "office-accessories", description: "Desk and office essentials.", image: CATIMG("1497366216548-37526070297c"), kinds: ["Desk Organizer","Notebook Cover","Mouse Pad","Cable Organizer","Desk Mat"], images: ["1497366216548-37526070297c","1518455027359-f3f8164ba6bd","1456735190827-d1262f71b8a3","1484480974693-6ca0a78fb36b","1505691938895-1758d7feb511"] },
  { name: "Home Decor Accessories", slug: "home-decor-accessories", description: "Small decor accessories for home spaces.", image: CATIMG("1513519245088-0e12902e5a38"), kinds: ["Decor Clock","Vase","Wall Hook","Candle Holder","Table Accent"], images: ["1513519245088-0e12902e5a38","1505691938895-1758d7feb511","1524758631624-e2822e304c36","1493663284031-b7e3aefcae8e","1586023492125-27b2c045efd7"] },
  { name: "Keychains", slug: "keychains", description: "Keychains and small carry accessories.", image: CATIMG("1582719471384-894fbb16e074"), kinds: ["Leather Keychain","Metal Keychain","Charm Keychain","Car Key Holder","Mini Key Pouch"], images: ["1582719471384-894fbb16e074","1624222247344-550fb60583dc","1606503825008-909a67e63c3d","1618354691373-d851c5c3a990","1598532163257-ae3c6b2524b6"] },
  { name: "Card Holders", slug: "card-holders", description: "Slim card holders for daily essentials.", image: CATIMG("1606503825008-909a67e63c3d"), kinds: ["Slim Card Holder","Metal Card Case","Leather Card Holder","ID Holder","Travel Card Holder"], images: ["1606503825008-909a67e63c3d","1627123424574-724758594e93","1624222247344-550fb60583dc","1618354691373-d851c5c3a990","1553062407-98eeb64c6ab0"] },
  { name: "Eyewear Accessories", slug: "eyewear-accessories", description: "Cases and accessories for eyewear.", image: CATIMG("1574258495973-f010dfbb5371"), kinds: ["Glasses Case","Lens Cloth Kit","Eyewear Chain","Sunglass Pouch","Hard Glasses Case"], images: ["1574258495973-f010dfbb5371","1511499767150-a48a237f0083","1473496169904-658ba7c44d8a","1572635196237-14b3f281503f","1508296695146-257a814070b4"] },
  { name: "Fitness Accessories", slug: "fitness-accessories", description: "Accessories for workouts and active days.", image: CATIMG("1517836357463-d25dfeac3438"), kinds: ["Gym Bag","Water Bottle Holder","Sweat Band","Sports Pouch","Yoga Strap"], images: ["1517836357463-d25dfeac3438","1571019613454-1cb2f99b2d8b","1518310383802-640c2de311b2","1599058945522-28d584b6f0ff","1526506118085-60ce8714f8c5"] },
  { name: "Baby Accessories", slug: "baby-accessories", description: "Cute and useful baby accessories.", image: CATIMG("1515488042361-ee00e0ddd4e4"), kinds: ["Baby Bag","Baby Headband","Bib Set","Baby Pouch","Soft Toy Clip"], images: ["1515488042361-ee00e0ddd4e4","1522771930-78848d9293e8","1519689680058-324335c77eba","1596461404969-9ae70f2830c1","1503454537195-1dcabb73ffb9"] },
  { name: "Kids Accessories", slug: "kids-accessories", description: "Fun accessories for kids.", image: CATIMG("1503919545889-aef636e10ad4"), kinds: ["Kids Backpack","Kids Cap","Kids Watch","Kids Sunglasses","Kids Lunch Pouch"], images: ["1503919545889-aef636e10ad4","1514090458221-65bb69cf63e6","1566454825481-9c5a5e2d0e9b","1622290291468-a28f7a7dc6a8","1471286174890-9c112ffca5b4"] },
  { name: "Men's Accessories", slug: "mens-accessories", description: "Accessories for men's everyday style.", image: CATIMG("1523170335258-f5ed11844a49"), kinds: ["Cufflinks Set","Tie Clip","Men Bracelet","Leather Wallet","Dress Belt"], images: ["1523170335258-f5ed11844a49","1618354691373-d851c5c3a990","1627123424574-724758594e93","1593030761757-71fae45fa0e7","1507679799987-c73779587ccf"] },
  { name: "Women's Accessories", slug: "womens-accessories", description: "Accessories for women's everyday style.", image: CATIMG("1483985988355-763728e1935b"), kinds: ["Handbag","Hair Clip","Fashion Necklace","Bracelet Set","Mini Purse"], images: ["1483985988355-763728e1935b","1599643478518-a784e5dc4c8f","1584917865442-de89df76afd3","1535632066927-ab7c9ab60908","1529139574466-a303027c1d8b"] },
  { name: "Wedding Accessories", slug: "wedding-accessories", description: "Elegant accessories for special occasions.", image: CATIMG("1537633552985-df8429e8048b"), kinds: ["Bridal Hair Pin","Pearl Necklace","Elegant Clutch","Boutonniere Pin","Veil Comb"], images: ["1537633552985-df8429e8048b","1515562141207-7a88fb7ce338","1599643478518-a784e5dc4c8f","1602751584552-8ba73aad10e1","1535632066927-ab7c9ab60908"] },
  { name: "Party Accessories", slug: "party-accessories", description: "Accessories that stand out at events.", image: CATIMG("1492684223066-81342ee5ff30"), kinds: ["Statement Earrings","Party Clutch","Sparkle Bracelet","Event Necklace","Decor Hair Band"], images: ["1492684223066-81342ee5ff30","1535632066927-ab7c9ab60908","1515562141207-7a88fb7ce338","1599643478518-a784e5dc4c8f","1611652022419-a9419f74343d"] },
  { name: "Beach Accessories", slug: "beach-accessories", description: "Beach-day essentials and accessories.", image: CATIMG("1507525428034-b723cf961d3e"), kinds: ["Beach Tote","Sun Hat","Beach Pouch","Flip Flop Bag","Towel Strap"], images: ["1507525428034-b723cf961d3e","1521369909029-2afed882baee","1534215754734-18e55d13e346","1519046904884-53103b34b206","1473496169904-658ba7c44d8a"] },
  { name: "Car Accessories", slug: "car-accessories", description: "Useful accessories for your car.", image: CATIMG("1503376780353-7e6692767b70"), kinds: ["Car Phone Mount","Car Charger","Seat Organizer","Car Perfume","Sunshade Clip"], images: ["1503376780353-7e6692767b70","1583863788434-e58a36330cf0","1607860108855-64acf2078ed9","1542362567-b07e54358753","1617814076367-b759c7d7e738"] },
  { name: "Bike Accessories", slug: "bike-accessories", description: "Accessories for riders and cyclists.", image: CATIMG("1485965120184-e220f721d03e"), kinds: ["Bike Phone Mount","Cycling Gloves","Bike Light","Saddle Bag","Bike Bell"], images: ["1485965120184-e220f721d03e","1532298229144-0ec0c57515c7","1475666675596-cca2035b3d79","1511994298241-608e28f14fde","1534787238916-9ba6764efd4f"] },
  { name: "Pet Accessories", slug: "pet-accessories", description: "Accessories for pets and owners.", image: CATIMG("1601758228041-f3b2795255f1"), kinds: ["Pet Collar","Pet Leash","Pet Tag","Pet Bandana","Pet Pouch"], images: ["1601758228041-f3b2795255f1","1583337130417-3346a1be7dee","1548199973-03cce0bbc87b","1596492784531-6e6eb5ea9993","1517849845537-4d257902454a"] },
  { name: "School Accessories", slug: "school-accessories", description: "School-ready accessories for students.", image: CATIMG("1456735190827-d1262f71b8a3"), kinds: ["Pencil Case","School Backpack","Lunch Bag","Book Cover","ID Lanyard"], images: ["1456735190827-d1262f71b8a3","1527864550417-7fd91fc51a46","1588072432836-e10032774350","1513542789411-b6a5d4f31634","1503676260728-1c00da094a0b"] },
  { name: "Gift Sets", slug: "gift-sets", description: "Gift-ready accessory sets.", image: CATIMG("1513201099705-a9746e1e201f"), kinds: ["Gift Box Set","Couple Gift Set","Travel Gift Set","Beauty Gift Set","Accessory Bundle"], images: ["1513201099705-a9746e1e201f","1549465220-1a8b9238cd48","1512909006721-3d6018887383","1607083206968-13611e3d76db","1549062572-544a64fb0c56"] },
  { name: "Luxury Picks", slug: "luxury-picks", description: "Premium accessories with a refined finish.", image: CATIMG("1523170335258-f5ed11844a49"), kinds: ["Premium Watch","Leather Wallet","Designer Sunglasses","Luxury Bracelet","Signature Bag"], images: ["1523170335258-f5ed11844a49","1524592094714-0f0654e20314","1511499767150-a48a237f0083","1599643478518-a784e5dc4c8f","1548036328-c9fa89d128fa"] },
  { name: "Eco Accessories", slug: "eco-accessories", description: "Eco-friendly accessory choices.", image: CATIMG("1542601906990-b4d3fb778b09"), kinds: ["Canvas Tote","Bamboo Case","Eco Bottle Pouch","Reusable Pouch","Natural Fiber Bag"], images: ["1542601906990-b4d3fb778b09","1544816155-12df9643f363","1529139574466-a303027c1d8b","1618354691373-d851c5c3a990","1594223274512-ad4803739b7c"] },
  { name: "Winter Accessories", slug: "winter-accessories", description: "Warm accessories for cold weather travel.", image: CATIMG("1516762689617-e1cffcef479d"), kinds: ["Beanie","Warm Scarf","Gloves","Neck Warmer","Knit Cap"], images: ["1516762689617-e1cffcef479d","1529139574466-a303027c1d8b","1576871337622-98d48d1cf531","1483985988355-763728e1935b","1510598155053-cdca7dea7f93"] },
  { name: "Summer Accessories", slug: "summer-accessories", description: "Light accessories for sunny days.", image: CATIMG("1507525428034-b723cf961d3e"), kinds: ["Sun Hat","Beach Bag","Straw Pouch","Light Scarf","Summer Bracelet"], images: ["1507525428034-b723cf961d3e","1521369909029-2afed882baee","1511499767150-a48a237f0083","1529139574466-a303027c1d8b","1599643478518-a784e5dc4c8f"] },
  { name: "Phone Stands & Mounts", slug: "phone-stands-mounts", description: "Stands and mounts for hands-free use.", image: CATIMG("1586953208448-b95a79798f07"), kinds: ["Desk Phone Stand","Car Mount","Ring Stand","Adjustable Mount","Foldable Stand"], images: ["1586953208448-b95a79798f07","1601593346740-925612772716","1580910051074-3eb694886505","1616353071588-708dcff912e2","1592899677977-9c10ca588bbd"] },
  { name: "Power Banks", slug: "power-banks", description: "Portable power for busy days.", image: CATIMG("1609592424109-dd4d14b4a1a6"), kinds: ["Slim Power Bank","Fast Power Bank","Mini Power Bank","High Capacity Power Bank","Wireless Power Bank"], images: ["1609592424109-dd4d14b4a1a6","1585338107529-13afc5f02586","1609091839311-d5365f9ff1c5","1583863788434-e58a36330cf0","1625842268584-8f3296236761"] },
  { name: "Cable Organizers", slug: "cable-organizers", description: "Keep cables neat at home and on the go.", image: CATIMG("1609091839311-d5365f9ff1c5"), kinds: ["Cable Pouch","Cable Clip Set","Cord Organizer","Tech Pouch","Cable Sleeve"], images: ["1609091839311-d5365f9ff1c5","1583863788434-e58a36330cf0","1553531384-cc64ac80f931","1527864550417-7fd91fc51a46","1497366216548-37526070297c"] },
  { name: "Wristbands", slug: "wristbands", description: "Wristbands for style and sport.", image: CATIMG("1576566588028-4147f3842f27"), kinds: ["Sport Wristband","Leather Wristband","Beaded Wristband","Fitness Band","Charm Wristband"], images: ["1576566588028-4147f3842f27","1611652022419-a9419f74343d","1599643478518-a784e5dc4c8f","1517836357463-d25dfeac3438","1523170335258-f5ed11844a49"] },
  { name: "Luggage & Packing", slug: "luggage-packing", description: "Packing accessories for organized travel.", image: CATIMG("1565026057447-bc90a3dceb87"), kinds: ["Packing Cube Set","Travel Bag","Shoe Pouch","Laundry Pouch","Luggage Organizer"], images: ["1565026057447-bc90a3dceb87","1553531384-cc64ac80f931","1488646953014-85cb44e25828","1581553680321-4fffae59fccd","1527631746610-bca00a040d60"] },
  { name: "Umbrellas & Rain Gear", slug: "umbrellas-rain-gear", description: "Rain-ready accessories for Kampala weather.", image: CATIMG("1515694346937-94d85e41e6f0"), kinds: ["Compact Umbrella","Rain Pouch","Waterproof Bag Cover","Rain Hat","Travel Umbrella"], images: ["1515694346937-94d85e41e6f0","1534274988757-a28bf1a57c17","1527766833261-b09c3163a791","1501691223387-dd0500403074","1429552077091-836152271555"] },
  { name: "Formal Accessories", slug: "formal-accessories", description: "Sharp accessories for formal looks.", image: CATIMG("1507679799987-c73779587ccf"), kinds: ["Tie Set","Pocket Square","Cufflinks","Dress Watch","Formal Belt"], images: ["1507679799987-c73779587ccf","1593030761757-71fae45fa0e7","1523170335258-f5ed11844a49","1524592094714-0f0654e20314","1627123424574-724758594e93"] },
  { name: "Street Style Accessories", slug: "street-style-accessories", description: "Bold accessories for street style.", image: CATIMG("1523398002811-999ca8dec234"), kinds: ["Crossbody Sling","Chain Necklace","Bucket Hat","Street Cap","Mini Backpack"], images: ["1523398002811-999ca8dec234","1534215754734-18e55d13e346","1553062407-98eeb64c6a62","1599643478518-a784e5dc4c8f","1511499767150-a48a237f0083"] },
  { name: "Content Creator Gear", slug: "content-creator-gear", description: "Accessories for creators and social media.", image: CATIMG("1611162617213-7d7a39e9b1d7"), kinds: ["Ring Light","Phone Tripod","Mic Clip","Creator Pouch","LED Light"], images: ["1611162617213-7d7a39e9b1d7","1516035069371-29a1b244cc32","1598550476439-6847785fcea6","1478737270239-2f02b77fc618","1526170375885-4d8ecf77b99f"] },
  { name: "Smartphone Protection", slug: "smartphone-protection", description: "Protective gear for phones and screens.", image: CATIMG("1603313011101-320f26a4f6f6"), kinds: ["Shock Case","Screen Protector","Camera Lens Guard","Armor Case","Clear Case"], images: ["1603313011101-320f26a4f6f6","1601593346740-925612772716","1512054502232-10a0a035d672","1592899677977-9c10ca588bbd","1609692814858-f7c8a3ee8eaf"] },
];

const COLORS = [
  "Black","White","Brown","Tan","Navy","Blue","Sky Blue","Red","Burgundy","Pink","Rose Gold",
  "Green","Olive","Mint","Yellow","Orange","Purple","Lavender","Gray","Silver","Gold","Beige","Cream","Teal"
];
const SIZES = ["Standard","Small","Medium","Large"];

function pick<T>(arr: T[], i: number) { return arr[i % arr.length]; }
function slugify(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

async function main() {
  console.log(`Seeding ${CATEGORIES.length} categories x 20 products = ${CATEGORIES.length * 20} products...`);
  let productCount = 0;
  let variantCount = 0;

  for (let ci = 0; ci < CATEGORIES.length; ci++) {
    const cat = CATEGORIES[ci];
    const category = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, imageUrl: cat.image },
      create: { name: cat.name, slug: cat.slug, description: cat.description, imageUrl: cat.image },
    });

    for (let pi = 0; pi < 20; pi++) {
      const kind = pick(cat.kinds, pi);
      const colorA = pick(COLORS, ci + pi);
      const colorB = pick(COLORS, ci + pi + 7);
      const colorC = pick(COLORS, ci + pi + 13);
      const colorD = pick(COLORS, ci + pi + 19);
      const name = `${kind} ${colorA} Edition ${pi + 1}`;
      const slug = `${cat.slug}-${slugify(kind)}-${String(pi + 1).padStart(2, "0")}`;
      const imageUrl = IMG(pick(cat.images, pi));
      const altImage = IMG(pick(cat.images, pi + 2));
      const basePrice = 25000 + ((ci * 7 + pi * 3) % 40) * 5000; // UGX 25k-220k
      const compareAtPrice = pi % 4 === 0 ? basePrice + 15000 : null;
      const featured = pi < 2;

      const product = await prisma.product.upsert({
        where: { slug },
        update: {
          name,
          description: `${name} in ${colorA}. A quality ${kind.toLowerCase()} from our ${cat.name.toLowerCase()} collection, selected for everyday use in Kampala. Available in multiple colors.`,
          price: basePrice,
          compareAtPrice,
          imageUrl,
          isActive: true,
          isFeatured: featured,
          categoryId: category.id,
        },
        create: {
          name,
          slug,
          description: `${name} in ${colorA}. A quality ${kind.toLowerCase()} from our ${cat.name.toLowerCase()} collection, selected for everyday use in Kampala. Available in multiple colors.`,
          price: basePrice,
          compareAtPrice,
          imageUrl,
          isActive: true,
          isFeatured: featured,
          categoryId: category.id,
        },
      });

      // Ensure at least primary + alt image rows exist
      const existingImages = await prisma.productImage.findMany({ where: { productId: product.id }, select: { id: true, url: true } });
      if (existingImages.length === 0) {
        await prisma.productImage.createMany({
          data: [
            { productId: product.id, url: imageUrl, sortOrder: 0, isPrimary: true },
            { productId: product.id, url: altImage, sortOrder: 1, isPrimary: false },
          ],
        });
      }

      const colors = [colorA, colorB, colorC, colorD];
      for (let vi = 0; vi < colors.length; vi++) {
        const color = colors[vi];
        const size = pick(SIZES, vi + pi);
        const sku = `AS-${cat.slug.slice(0, 3).toUpperCase()}-${String(ci + 1).padStart(2, "0")}${String(pi + 1).padStart(2, "0")}-${String(vi + 1)}`;
        const vPrice = basePrice + (vi === 0 ? 0 : vi * 5000);
        const stock = 3 + ((ci + pi + vi) % 18);
        await prisma.productVariant.upsert({
          where: { productId_color_size: { productId: product.id, color, size } },
          update: { price: vPrice, stock, isActive: true, sku },
          create: { productId: product.id, color, size, sku, price: vPrice, stock, isActive: true },
        });
        variantCount++;
      }

      productCount++;
      if (productCount % 100 === 0) console.log(`  ...${productCount} products seeded`);
    }
  }

  const [cats, prods, vars] = await Promise.all([
    prisma.category.count(),
    prisma.product.count(),
    prisma.productVariant.count(),
  ]);
  console.log(JSON.stringify({ seededProducts: productCount, seededVariantRows: variantCount, totals: { categories: cats, products: prods, variants: vars } }));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
