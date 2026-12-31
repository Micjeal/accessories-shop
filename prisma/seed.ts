import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const PERMISSIONS: { name: string; description: string }[] = [
  { name: "product:create", description: "Create products" },
  { name: "product:update", description: "Update products and stock" },
  { name: "product:delete", description: "Delete products" },
  { name: "product:view", description: "View products" },
  { name: "order:view", description: "View orders" },
  { name: "order:update", description: "Update order status" },
  { name: "order:delete", description: "Delete orders" },
  { name: "user:view", description: "View users" },
  { name: "user:create", description: "Create users" },
  { name: "user:update", description: "Update users" },
  { name: "user:delete", description: "Delete users" },
  { name: "role:manage", description: "Manage roles and permissions" },
  { name: "report:view", description: "View reports and dashboard statistics" },
  { name: "settings:manage", description: "Manage shop settings" },
  { name: "analytics:view", description: "View analytics and sales reports" },
  { name: "discount:create", description: "Create discount codes" },
  { name: "discount:update", description: "Update discount codes" },
  { name: "discount:delete", description: "Delete discount codes" },
  { name: "marketing:manage", description: "Manage banners and newsletter" },
  { name: "review:moderate", description: "Moderate product reviews" },
];

const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.name);

const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS.filter((name) => name !== "role:manage"),
  MANAGER: [
    "product:create",
    "product:update",
    "product:view",
    "order:view",
    "order:update",
    "report:view",
    "analytics:view",
    "discount:create",
    "discount:update",
    "marketing:manage",
    "review:moderate",
  ],
  STAFF: ["product:view", "order:view", "order:update", "review:moderate"],
  CUSTOMER: ["product:view", "order:view"],
};

const ROLES: { name: string; description: string }[] = [
  { name: "SUPER_ADMIN", description: "Full access, including role management" },
  { name: "ADMIN", description: "Store administrator" },
  { name: "MANAGER", description: "Manages catalog and orders" },
  { name: "STAFF", description: "Handles orders and product updates" },
  { name: "CUSTOMER", description: "Shop customer" },
];

const CATEGORIES: {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
}[] = [
  {
    name: "Bags & Backpacks",
    slug: "bags",
    description: "Totes, handbags, backpacks and crossbody bags.",
    imageUrl: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=1200&h=900&fit=crop&auto=format&q=80",
  },
  {
    name: "Phone Accessories",
    slug: "phone-accessories",
    description: "Cases, chargers, cables and power banks.",
    imageUrl: "https://images.unsplash.com/photo-1601593346740-925612772716?w=1200&h=900&fit=crop&auto=format&q=80",
  },
  {
    name: "Watches",
    slug: "watches",
    description: "Classic, sport and smart watches.",
    imageUrl: "https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=1200&h=900&fit=crop&auto=format&q=80",
  },
  {
    name: "Jewelry",
    slug: "jewelry",
    description: "Necklaces, bracelets, rings and earrings.",
    imageUrl: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&h=900&fit=crop&auto=format&q=80",
  },
  {
    name: "Audio & Headphones",
    slug: "audio",
    description: "Earbuds, headphones and speakers.",
    imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200&h=900&fit=crop&auto=format&q=80",
  },
  {
    name: "Sunglasses",
    slug: "sunglasses",
    description: "Everyday and designer-style shades.",
    imageUrl: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=1200&h=900&fit=crop&auto=format&q=80",
  },
  {
    name: "Wallets & Belts",
    slug: "wallets-belts",
    description: "Leather wallets, card holders and belts.",
    imageUrl: "https://images.unsplash.com/photo-1627123424574-724758594e93?w=1200&h=900&fit=crop&auto=format&q=80",
  },
  {
    name: "Chargers & Cables",
    slug: "chargers",
    description: "Fast chargers, USB-C cables and adapters.",
    imageUrl: "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=1200&h=900&fit=crop&auto=format&q=80",
  },
];

type SeedVariant = {
  sku: string;
  color: string;
  size: string;
  price: number;
  stock: number;
};

type SeedProduct = {
  name: string;
  slug: string;
  categorySlug: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  attributes: Record<string, string | number>;
  isFeatured?: boolean;
  variants: SeedVariant[];
};

const PRODUCTS: SeedProduct[] = [
  {
    name: "Classic Leather Watch",
    slug: "classic-leather-watch",
    categorySlug: "watches",
    description:
      "A timeless round-dial watch with a soft genuine leather strap. Clean indices and a slim case make it easy to dress up or down.",
    price: 85000,
    compareAtPrice: 110000,
    attributes: {
      strap: "Genuine leather",
      movement: "Quartz",
      waterResistance: "3 ATM",
      caseSize: "38-42 mm",
    },
    isFeatured: true,
    variants: [
      { sku: "CLW-BRN-42", color: "Brown", size: "42mm", price: 85000, stock: 8 },
      { sku: "CLW-BLK-42", color: "Black", size: "42mm", price: 85000, stock: 5 },
      { sku: "CLW-BRN-38", color: "Brown", size: "38mm", price: 89000, stock: 0 },
    ],
  },
  {
    name: "Minimalist Steel Watch",
    slug: "minimalist-steel-watch",
    categorySlug: "watches",
    description:
      "A pared-back stainless steel watch with a sunray dial and link bracelet. Light on the wrist, sharp with any outfit.",
    price: 120000,
    attributes: {
      strap: "Stainless steel",
      movement: "Quartz",
      waterResistance: "5 ATM",
      caseSize: "40 mm",
    },
    isFeatured: true,
    variants: [
      { sku: "MSW-SLV-40", color: "Silver", size: "40mm", price: 120000, stock: 6 },
      { sku: "MSW-GLD-40", color: "Gold", size: "40mm", price: 125000, stock: 3 },
    ],
  },
  {
    name: "Retro Round Sunglasses",
    slug: "retro-round-sunglasses",
    categorySlug: "sunglasses",
    description:
      "Throwback round frames with UV400 lenses. Lightweight, comfortable and made for sunny afternoons in Kampala.",
    price: 35000,
    attributes: {
      frame: "Acetate",
      lens: "UV400",
      fit: "Unisex",
    },
    variants: [
      { sku: "RRS-TOR-OS", color: "Tortoise", size: "One Size", price: 35000, stock: 12 },
      { sku: "RRS-BLK-OS", color: "Black", size: "One Size", price: 35000, stock: 9 },
    ],
  },
  {
    name: "Canvas Everyday Tote",
    slug: "canvas-everyday-tote",
    categorySlug: "bags",
    description:
      "A roomy zip-top tote in heavy cotton canvas. Fits a laptop, a water bottle and the rest of your day without fuss.",
    price: 45000,
    attributes: {
      material: "Heavy cotton canvas",
      capacity: "15 L",
      closure: "Zip top",
    },
    variants: [
      { sku: "CET-BEI-MD", color: "Beige", size: "Medium", price: 45000, stock: 10 },
      { sku: "CET-OLV-MD", color: "Olive", size: "Medium", price: 45000, stock: 4 },
      { sku: "CET-BLK-LG", color: "Black", size: "Large", price: 52000, stock: 0 },
    ],
  },
  {
    name: "Urban Laptop Backpack",
    slug: "urban-laptop-backpack",
    categorySlug: "bags",
    description:
      "A water-resistant commuter backpack with a padded sleeve for laptops up to 15.6 inches, plus three quick-access pockets.",
    price: 95000,
    compareAtPrice: 115000,
    attributes: {
      material: "Water-resistant nylon",
      fits: "Up to 15.6-inch laptop",
      pockets: "Padded laptop sleeve + 3 exterior pockets",
    },
    isFeatured: true,
    variants: [
      { sku: "ULB-CHA-OS", color: "Charcoal", size: "One Size", price: 95000, stock: 7 },
      { sku: "ULB-NVY-OS", color: "Navy", size: "One Size", price: 95000, stock: 2 },
    ],
  },
  {
    name: "Beaded Statement Necklace",
    slug: "beaded-statement-necklace",
    categorySlug: "jewelry",
    description:
      "Hand-threaded glass beads on a 48 cm strand with a secure lobster clasp. A bold pop of colour for simple outfits.",
    price: 28000,
    attributes: {
      material: "Glass beads",
      length: "48 cm",
      clasp: "Lobster claw",
    },
    variants: [
      { sku: "BSN-MUL-OS", color: "Multi", size: "One Size", price: 28000, stock: 15 },
      { sku: "BSN-ERT-OS", color: "Earth Tones", size: "One Size", price: 28000, stock: 5 },
    ],
  },
  {
    name: "Slim Bifold Wallet",
    slug: "slim-bifold-wallet",
    categorySlug: "wallets-belts",
    description:
      "A tidy bifold wallet in soft PU leather with six card slots and two note compartments. Fits comfortably in a front pocket.",
    price: 32000,
    attributes: {
      material: "PU leather",
      cardSlots: 6,
      billCompartments: 2,
    },
    variants: [
      { sku: "SBW-BRN-OS", color: "Brown", size: "One Size", price: 32000, stock: 14 },
      { sku: "SBW-BLK-OS", color: "Black", size: "One Size", price: 32000, stock: 11 },
    ],
  },
  {
    name: "Shockproof Phone Case",
    slug: "shockproof-phone-case",
    categorySlug: "phone-accessories",
    description:
      "A slim case with reinforced corners and a raised camera lip. Military-grade drop protection that still works with wireless chargers.",
    price: 25000,
    attributes: {
      material: "TPU + polycarbonate",
      protection: "Military-grade drop protection",
      wirelessCharging: "Compatible",
    },
    variants: [
      { sku: "SPC-CLR-61", color: "Clear", size: "6.1 inch", price: 25000, stock: 20 },
      { sku: "SPC-BLK-61", color: "Black", size: "6.1 inch", price: 25000, stock: 13 },
      { sku: "SPC-CLR-67", color: "Clear", size: "6.7 inch", price: 25000, stock: 0 },
    ],
  },
  {
    name: "Tempered Glass Screen Protector",
    slug: "tempered-glass-screen-protector",
    categorySlug: "phone-accessories",
    description:
      "A 9H tempered glass screen protector with an oleophobic coating. Comes as a 2-pack with an alignment frame and cleaning kit.",
    price: 15000,
    attributes: {
      hardness: "9H",
      pack: "2-pack",
      finish: "Oleophobic coating",
    },
    variants: [
      { sku: "TGS-CLR-61", color: "Clear", size: "6.1 inch", price: 15000, stock: 0 },
      { sku: "TGS-CLR-67", color: "Clear", size: "6.7 inch", price: 15000, stock: 0 },
    ],
  },
  {
    name: "20W Fast Charger",
    slug: "20w-fast-charger",
    categorySlug: "chargers",
    description:
      "A compact 20W USB-C Power Delivery charger with a UK 3-pin plug. Fast, safe charging for phones, tablets and small accessories.",
    price: 40000,
    attributes: {
      output: "20W USB-C Power Delivery",
      plug: "UK 3-pin",
      ports: "1x USB-C",
    },
    variants: [
      { sku: "FC20-WHT-UK", color: "White", size: "UK Plug", price: 40000, stock: 18 },
      { sku: "FC20-BLK-UK", color: "Black", size: "UK Plug", price: 42000, stock: 6 },
    ],
  },
  {
    name: "Wireless Bluetooth Earbuds",
    slug: "wireless-bluetooth-earbuds",
    categorySlug: "audio",
    description:
      "True wireless earbuds with touch controls and up to 24 hours of playback with the charging case. Bluetooth 5.3 pairs quickly and stays connected.",
    price: 75000,
    compareAtPrice: 90000,
    attributes: {
      bluetooth: "5.3",
      battery: "24 hours with charging case",
      charging: "USB-C",
    },
    isFeatured: true,
    variants: [
      { sku: "WBE-WHT-OS", color: "White", size: "One Size", price: 75000, stock: 9 },
      { sku: "WBE-BLK-OS", color: "Black", size: "One Size", price: 75000, stock: 4 },
      { sku: "WBE-PNK-OS", color: "Pink", size: "One Size", price: 75000, stock: 0 },
    ],
  },
  {
    name: "Over-Ear Studio Headphones",
    slug: "over-ear-studio-headphones",
    categorySlug: "audio",
    description:
      "Cushioned over-ear headphones with active noise cancelling, 40 mm drivers and 40 hours of battery life. Wired or wireless listening.",
    price: 145000,
    attributes: {
      driver: "40 mm",
      battery: "40 hours",
      noiseCancelling: "Active",
      connectivity: "Bluetooth + 3.5 mm",
    },
    variants: [
      { sku: "OSH-BLK-OS", color: "Black", size: "One Size", price: 145000, stock: 5 },
      { sku: "OSH-SLV-OS", color: "Silver", size: "One Size", price: 150000, stock: 0 },
    ],
  },
];

function optionalEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

async function main() {
  const isProduction = process.env.NODE_ENV === "production";
  const seedDemoData = process.env.SEED_DEMO_DATA === "true";

  // Roles
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }

  // Permissions
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: permission.name },
      update: { description: permission.description },
      create: permission,
    });
  }

  // Role -> permission mappings
  for (const [roleName, permissionNames] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });

    for (const permissionName of permissionNames) {
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { name: permissionName },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permission.id,
          },
        },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }

    // Remove any stale permissions not in the desired set
    const current = await prisma.rolePermission.findMany({ where: { roleId: role.id } });
    const desiredIds = new Set(
      (
        await prisma.permission.findMany({
          where: { name: { in: permissionNames } },
          select: { id: true },
        })
      ).map((p) => p.id),
    );
    const stale = current.filter((rp) => !desiredIds.has(rp.permissionId));
    if (stale.length > 0) {
      await prisma.rolePermission.deleteMany({
        where: {
          roleId: role.id,
          permissionId: { in: stale.map((s) => s.permissionId) },
        },
      });
    }
  }

  // Seed users from env (optional). Never create default/known-password users.
  const adminEmail = optionalEnv("ADMIN_EMAIL");
  const adminPassword = optionalEnv("ADMIN_PASSWORD");
  const managerEmail = optionalEnv("MANAGER_EMAIL");
  const managerPassword = optionalEnv("MANAGER_PASSWORD");

  const seedUsers: Array<{ roleName: string; name: string; email: string; password: string }> = [];
  if (adminEmail && adminPassword) {
    seedUsers.push({ roleName: "SUPER_ADMIN", name: "Shop Admin", email: adminEmail, password: adminPassword });
  } else {
    console.log("Seed: skipping SUPER_ADMIN user (set ADMIN_EMAIL and ADMIN_PASSWORD to create).");
  }
  if (managerEmail && managerPassword) {
    seedUsers.push({ roleName: "MANAGER", name: "Shop Manager", email: managerEmail, password: managerPassword });
  } else {
    console.log("Seed: skipping MANAGER user (set MANAGER_EMAIL and MANAGER_PASSWORD to create).");
  }

  for (const u of seedUsers) {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: u.roleName } });
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (existing) {
      console.log(`Seed: user exists, leaving unchanged (${u.email}).`);
      continue;
    }
    const passwordHash = await bcrypt.hash(u.password, 12);
    await prisma.user.create({
      data: {
        name: u.name,
        email: u.email,
        passwordHash,
        roleId: role.id,
        isActive: true,
      },
    });
    console.log(`Seed: created user ${u.email} (${u.roleName}).`);
  }

  // Categories (create if missing; do not overwrite existing data)
  for (const category of CATEGORIES) {
    const existing = await prisma.category.findUnique({ where: { slug: category.slug } });
    if (!existing) {
      await prisma.category.create({ data: category });
      console.log(`Seed: created category ${category.slug}.`);
    }
  }

  // Demo products/variants are opt-in to avoid overwriting real/prod data.
  if (seedDemoData) {
    for (const product of PRODUCTS) {
      const category = await prisma.category.findUniqueOrThrow({
        where: { slug: product.categorySlug },
      });
      const imageUrlBySlug: Record<string, string> = {"classic-leather-watch":"https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=1200&h=1200&fit=crop&auto=format&q=80","minimalist-steel-watch":"https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?w=1200&h=1200&fit=crop&auto=format&q=80","retro-round-sunglasses":"https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=1200&h=1200&fit=crop&auto=format&q=80","urban-laptop-backpack":"https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=1200&h=1200&fit=crop&auto=format&q=80","canvas-everyday-tote":"https://images.unsplash.com/photo-1544816155-12df9643f363?w=1200&h=1200&fit=crop&auto=format&q=80","slim-bifold-wallet":"https://images.unsplash.com/photo-1627123424574-724758594e93?w=1200&h=1200&fit=crop&auto=format&q=80","beaded-statement-necklace":"https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&h=1200&fit=crop&auto=format&q=80","shockproof-phone-case":"https://images.unsplash.com/photo-1601593346740-925612772716?w=1200&h=1200&fit=crop&auto=format&q=80","tempered-glass-screen-protector":"https://images.unsplash.com/photo-1512054502232-10a0a035d672?w=1200&h=1200&fit=crop&auto=format&q=80","20w-fast-charger":"https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=1200&h=1200&fit=crop&auto=format&q=80","wireless-bluetooth-earbuds":"https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=1200&h=1200&fit=crop&auto=format&q=80","over-ear-studio-headphones":"https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200&h=1200&fit=crop&auto=format&q=80"};
    const imageUrl = imageUrlBySlug[product.slug] ?? `https://placehold.co/600x600?text=${encodeURIComponent(product.name)}`;
      const data = {
        name: product.name,
        description: product.description,
        price: product.price,
        compareAtPrice: product.compareAtPrice ?? null,
        imageUrl,
        attributes: product.attributes as Prisma.InputJsonValue,
        isActive: true,
        isFeatured: product.isFeatured ?? false,
        categoryId: category.id,
      };

      const existingProduct = await prisma.product.findUnique({ where: { slug: product.slug } });
      if (existingProduct) {
        console.log(`Seed: product exists, leaving unchanged (${product.slug}).`);
        continue;
      }
      const savedProduct = await prisma.product.create({ data: { ...data, slug: product.slug } });

      for (const variant of product.variants) {
        const existingVariant = await prisma.productVariant.findUnique({ where: { sku: variant.sku } });
        if (existingVariant) continue;
        await prisma.productVariant.create({
          data: {
            productId: savedProduct.id,
            sku: variant.sku,
            color: variant.color,
            size: variant.size,
            price: variant.price,
            stock: variant.stock,
            isActive: true,
          },
        });
      }
    }
    console.log("Seed: demo product seeding enabled (SEED_DEMO_DATA=true).");
  } else {
    console.log("Seed: skipping demo products (set SEED_DEMO_DATA=true to seed demo catalog).");
  }

  // Store settings singleton (idempotent). Do not overwrite admin-edited values.
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      storeName: "Accessories Shop",
      tagline: "Everyday accessories for Kampala life",
      logoUrl: null,
      faviconUrl: null,
      contactEmail: null,
      contactPhone: null,
      whatsappNumber: null,
      address: null,
      openingHours: null,
      currency: "UGX",
      announcement: null,
      announcementActive: false,
      deliveryFee: 0,
      deliveryKampalaFee: null,
      deliveryUpcountryFee: null,
      freeDeliveryThreshold: null,
      deliveryNote: null,
      estimatedDeliveryDays: null,
      codEnabled: true,
      mtnNumber: null,
      mtnName: null,
      airtelNumber: null,
      airtelName: null,
      bankDetails: null,
      paymentInstructions: null,
      facebookUrl: null,
      instagramUrl: null,
      tiktokUrl: null,
      xUrl: null,
      metaTitle: null,
      metaDescription: null,
      ogImageUrl: null,
      returnsPolicy: null,
      privacyPolicy: null,
      termsPolicy: null,
    },
  });

  console.log(`Seed complete (production=${isProduction}, demoData=${seedDemoData}).`);

}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
