import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

type Args = { file: string; dryRun: boolean; apply: boolean; force: boolean };
function parseArgs(argv: string[]): Args {
  const args: Args = { file: "", dryRun: false, apply: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--file") args.file = argv[++i] || "";
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--apply") args.apply = true;
    else if (a === "--force") args.force = true;
    else if (a === "--help" || a === "-h") args.file = args.file;
    else if (!a.startsWith("-") && !args.file) args.file = a;
  }
  return args;
}

// Full backup/restore table list (all Prisma models). FK-safe insert order.
// Required prefix: roles, permissions, rolePermissions, users, categories, products, variants, settings, then rest.
const TABLES_IN_ORDER = [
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

type TableName = typeof TABLES_IN_ORDER[number];

async function counts(prisma: PrismaClient) {
  const out: Record<string, number> = {};
  for (const t of TABLES_IN_ORDER) {
    out[t] = await (prisma as any)[t].count();
  }
  return out;
}

function total(c: Record<string, number>) {
  return Object.values(c).reduce((a, b) => a + b, 0);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file) {
    console.error("Usage: npx tsx scripts/restore-backup.ts --file <backup.json> [--dry-run] [--apply] [--force]");
    process.exit(2);
  }
  if (args.apply && args.dryRun) {
    console.error("Choose either --dry-run or --apply, not both.");
    process.exit(2);
  }
  const dryRun = args.dryRun || !args.apply;

  const file = path.resolve(args.file);
  if (!fs.existsSync(file)) {
    console.error(`Backup file not found: ${file}`);
    process.exit(2);
  }
  const backup = JSON.parse(fs.readFileSync(file, "utf8"));
  const meta = backup._meta ?? null;

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const before = await counts(prisma);
    const beforeTotal = total(before);

    console.log("RESTORE BACKUP");
    console.log(`file: ${file}`);
    console.log(`mode: ${dryRun ? "DRY-RUN (no writes)" : "APPLY"}`);
    console.log(`force: ${args.force}`);
    if (meta) console.log(`backup meta: ${JSON.stringify(meta)}`);

    console.log("\nTarget DB counts (before):");
    console.log(JSON.stringify(before, null, 2));
    console.log(`Target DB total rows: ${beforeTotal}`);

    console.log("\nBackup counts:");
    const backupCounts: Record<string, number> = {};
    for (const t of TABLES_IN_ORDER) {
      const v = backup[t];
      backupCounts[t] = Array.isArray(v) ? v.length : 0;
    }
    console.log(JSON.stringify(backupCounts, null, 2));

    if (dryRun) {
      if (beforeTotal > 0 && !args.force) {
        console.log("\nNOTE: target DB is not empty. --apply would be REFUSED without --force.");
      }
      console.log("\nDry-run plan (would insert per table, in FK order):");
      for (const t of TABLES_IN_ORDER) {
        console.log(`  - ${t}: ${backupCounts[t] ?? 0}`);
      }
      console.log("\nDry-run only. No data was written.");
      console.log("To apply: npx tsx scripts/restore-backup.ts --file <backup.json> --apply" + (beforeTotal > 0 ? " --force" : ""));
      return;
    }

    if (beforeTotal > 0 && !args.force) {
      console.error("\nREFUSED: target DB is not empty. Re-run with --force only if you intentionally want to restore into this DB.");
      process.exit(3);
    }

    // Safety: apply mode requires force when non-empty (checked above). For empty DB, proceed.
    console.log("\nApplying restore in FK-safe order...");
    // Insert parents first.
    for (const t of TABLES_IN_ORDER) {
      const rows = Array.isArray(backup[t]) ? backup[t] : [];
      if (rows.length === 0) {
        console.log(`skip ${t}: 0 rows`);
        continue;
      }
      const model = (prisma as any)[t];
      if (!model?.createMany) {
        console.log(`skip ${t}: model not available on Prisma client`);
        continue;
      }
      const result = await model.createMany({ data: rows, skipDuplicates: true });
      console.log(`inserted ${t}: ${result.count}/${rows.length} (skipDuplicates=true)`);
    }

    const after = await counts(prisma);
    console.log("\nTarget DB counts (after):");
    console.log(JSON.stringify(after, null, 2));

    // Verification: for each table present in backup, after >= before and after >= inserted expectation when db was empty.
    const mismatches: string[] = [];
    for (const t of TABLES_IN_ORDER) {
      const expected = backupCounts[t] ?? 0;
      if (beforeTotal === 0) {
        if ((after[t] ?? 0) !== expected) mismatches.push(`${t}: expected ${expected}, got ${after[t] ?? 0}`);
      } else {
        if ((after[t] ?? 0) < (before[t] ?? 0)) mismatches.push(`${t}: count decreased (${before[t]} -> ${after[t]})`);
      }
    }
    if (mismatches.length > 0) {
      console.error("\nCOUNT VERIFICATION FAILED:");
      for (const m of mismatches) console.error(`- ${m}`);
      process.exit(4);
    }

    console.log("\nCOUNT VERIFICATION PASSED.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("Restore failed:", e);
  process.exit(1);
});
