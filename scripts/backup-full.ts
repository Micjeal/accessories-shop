import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const TABLES = [
  "role",
  "permission",
  "rolePermission",
  "user",
  "category",
  "product",
  "productVariant",
  "storeSettings",
  "productImage",
  "discount",
  "banner",
  "newsletterSubscriber",
  "address",
  "wishlist",
  "order",
  "orderItem",
  "payment",
  "orderStatusHistory",
  "discountRedemption",
  "review",
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const out: Record<string, unknown> = {};
    out._meta = {
      createdAt: new Date().toISOString(),
      note: "Full production-transfer backup (all tables).",
      tables: [...TABLES],
    };

    const counts: Record<string, number> = {};
    for (const t of TABLES) {
      const rows = await (prisma as any)[t].findMany();
      out[t] = rows;
      counts[t] = Array.isArray(rows) ? rows.length : 0;
    }

    const dir = path.join(process.cwd(), "backups");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, "backup-full-production-transfer.json");
    fs.writeFileSync(file, JSON.stringify(out, null, 2));

    console.log(`BACKUP_FILE=${file}`);
    console.log(`BYTES=${fs.statSync(file).size}`);
    console.log("TABLE_COUNTS");
    for (const t of TABLES) {
      console.log(`${t}=${counts[t]}`);
    }

    // Required verification
    const checks = {
      rolePermissions: counts.rolePermission === 56,
      users: counts.user === 2,
      products: counts.product === 12,
      orders: counts.order === 1,
    };
    console.log("VERIFICATION " + JSON.stringify(checks));
    if (!Object.values(checks).every(Boolean)) {
      console.error("VERIFICATION_FAILED");
      process.exit(1);
    }
    console.log("VERIFICATION_OK");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
