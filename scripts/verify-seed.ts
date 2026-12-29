import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  try {
    const [roles, permissions, rolePermissions, users, categories, products, productVariants, orders] =
      await Promise.all([
        prisma.role.count(),
        prisma.permission.count(),
        prisma.rolePermission.count(),
        prisma.user.count(),
        prisma.category.count(),
        prisma.product.count(),
        prisma.productVariant.count(),
        prisma.order.count(),
      ]);

    console.log(`roles=${roles}`);
    console.log(`permissions=${permissions}`);
    console.log(`rolePermissions=${rolePermissions}`);
    console.log(`users=${users}`);
    console.log(`categories=${categories}`);
    console.log(`products=${products}`);
    console.log(`productVariants=${productVariants}`);
    console.log(`orders=${orders}`);

    const roleRows = await prisma.role.findMany({
      orderBy: { name: "asc" },
      select: {
        name: true,
        _count: { select: { users: true, permissions: true } },
      },
    });
    console.log("--- roles (name, permissions, users) ---");
    for (const r of roleRows) {
      console.log(`${r.name}: permissions=${r._count.permissions} users=${r._count.users}`);
    }

    const permissionRows = await prisma.permission.findMany({
      orderBy: { name: "asc" },
      select: { name: true },
    });
    console.log("--- permissions ---");
    console.log(permissionRows.map((p) => p.name).join(", "));

    const userRows = await prisma.user.findMany({
      orderBy: { email: "asc" },
      select: { email: true, name: true, isActive: true, role: { select: { name: true } } },
    });
    console.log("--- users (no secrets) ---");
    for (const u of userRows) {
      console.log(`${u.email} | ${u.role.name} | ${u.name} | active=${u.isActive}`);
    }

    const categoryRows = await prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    });
    console.log("--- categories ---");
    for (const c of categoryRows) {
      console.log(`${c.name} (${c.slug})`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Verification failed:", error);
  process.exitCode = 1;
});
