# Deployment (STEP 10 prep - no deploy performed)

This project is **not deployed** by this step. This document is the exact preparation/runbook.

## 1) Required environment variables

Set these in the hosting platform (Vercel/Render/etc.) and in `.env` locally as needed.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. Prisma Client + Prisma migrations use this. |
| `AUTH_SECRET` | Yes | JWT/session signing secret. **App fails clearly if missing** (no default fallback). Use a long random value. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public canonical site URL (metadata/sitemap/robots). Example: `https://shop.example.com`. |
| `CLOUDINARY_CLOUD_NAME` | Yes in production | Cloudinary cloud name for product image uploads. |
| `CLOUDINARY_API_KEY` | Yes in production | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Yes in production | Cloudinary API secret. |
| `NODE_ENV` | Platform-set | `production` in production. Controls secure cookies and upload fallback behavior. |

Seed-only (only when running `prisma/seed.ts` intentionally):
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` - creates SUPER_ADMIN only when both are set.
- `MANAGER_EMAIL`, `MANAGER_PASSWORD` - creates MANAGER only when both are set.
- `SEED_DEMO_DATA=true` - optional; seeds demo catalog only when explicitly set. Default is **off**.

## 2) Neon (PostgreSQL) setup

1. Create a Neon project/database.
2. Copy connection strings from Neon:
   - **Pooled** connection string (for app runtime/serverless): use for `DATABASE_URL` in the deployed app if your runtime benefits from pooling.
   - **Direct** (non-pooled) connection string: use for Prisma migrations (`prisma migrate deploy`).
3. This repo's `prisma.config.ts` currently reads `DATABASE_URL` for migrations/datasource. Therefore:
   - For migration runs, set `DATABASE_URL` to the **direct/non-pooled** Neon URL.
   - For the running app, set `DATABASE_URL` to the **pooled** URL (recommended on serverless). If you run migrations in the same environment, temporarily use direct URL for the migration command, then restore pooled URL.
   - Do not print secrets.

Recommended Neon `DATABASE_URL` params: `sslmode=require`.

## 3) Schema migration (production)

From a trusted machine/CI with access to the production DB:

```bash
# Use DIRECT (non-pooled) Neon URL for migrations
DATABASE_URL="<neon-direct-url>" npx prisma migrate deploy
```

Checks:
- command exits 0
- no destructive migration (this project uses additive migrations only)
- run `npx prisma migrate status` with the same direct URL if needed

## 4) Data transfer (local -> production)

Use the JSON backup + restore script. **Do not wipe production data.**

### Backup source
- Existing backup files are in `backups/` (local, gitignored).
- Create a fresh backup before transfer:

```bash
# local/dev DB (reads DATABASE_URL from .env)
npx tsx -e "(...)" # or use the project backup procedure
```

(Use the same JSON backup format already used by `backups/backup-before-*.json`.)

### Restore script (safe)
Script: `scripts/restore-backup.ts`

Safety rules:
- **Dry-run by default** (no writes unless `--apply` is passed).
- **Refuses to apply if target DB is not empty unless `--force` is passed.**
- Prints before/after counts and verifies counts.
- Uses `createMany(..., skipDuplicates: true)`.

Dry-run (required first):

```bash
# Point DATABASE_URL to TARGET DB (Neon direct/pool as appropriate for script)
DATABASE_URL="<target-db-url>" npx tsx scripts/restore-backup.ts --file backups/backup-before-step10.json --dry-run
```

Apply (only for an empty target DB):

```bash
DATABASE_URL="<target-db-url>" npx tsx scripts/restore-backup.ts --file backups/backup-before-step10.json --apply
```

Non-empty target DB requires explicit force (dangerous; do not use unless you understand the data):

```bash
DATABASE_URL="<target-db-url>" npx tsx scripts/restore-backup.ts --file backups/backup-before-step10.json --apply --force
```

### Count verification
After apply, verify:
- users/products/orders match expected source backup counts
- real order preserved (`ORD-20261228-D18BA325` in current local data)
- store settings exist
- no test rows

## 5) Production seed (safe)

`prisma/seed.ts` is now safe by default:
- Creates/updates roles + permissions (structural).
- Creates categories/settings only when missing / settings are not overwritten.
- **Does NOT create admin/manager users unless env vars are set.**
- **Does NOT seed demo products unless `SEED_DEMO_DATA=true`.**
- Does not overwrite existing category/product/user data.

Recommended production use:
- Run `prisma migrate deploy` first.
- Run seed only if you need roles/permissions/categories/settings bootstrapped.
- Provide `ADMIN_EMAIL`/`ADMIN_PASSWORD` only intentionally for initial admin creation.

## 6) Images (Cloudinary)

- In production, set Cloudinary env vars. Upload API stores Cloudinary `secure_url` and `publicId`.
- In dev (no Cloudinary vars), upload falls back to local `public/uploads/products`.
- In production, missing Cloudinary config returns a clear error (no ephemeral local-disk fallback).
- Existing local `/uploads/...` image URLs remain valid.

## 7) Security checklist

- `.env` is gitignored (do not commit secrets).
- `AUTH_SECRET` required (no fallback).
- Security headers configured in `next.config.ts` (nosniff, referrer policy, frame deny, permissions policy).
- Cloudinary remote image pattern configured in `next.config.ts`.
- No deploy performed in STEP 10.
