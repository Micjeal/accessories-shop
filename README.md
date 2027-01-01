# Accessories Shop

Next.js 16 (App Router) e-commerce app for accessories in Kampala, Uganda (UGX integer pricing).

## Stack
- Next.js 16.1.6 (App Router, Turbopack, `cacheComponents` enabled)
- React 19 + TypeScript
- Tailwind CSS v4
- Prisma 7 + PostgreSQL (`@prisma/adapter-pg`)
- Auth: custom email/password sessions (`jose` + `bcryptjs`) with role/permission checks
- Optional customer sign-in add-on: Neon Auth (Google + email OTP/magic-link via Neon) bridged into the app session
- PWA: manifest + service worker (`public/sw.js`)

## Main Features
- Storefront: home, category pages, search, product detail, cart, wishlist, checkout, account/orders
- Search/category UX: URL-persisted filters/sort, split layout, quick add-to-cart, product image color switching by variant
- Admin: dashboard, orders, products, staff users, customers, roles/permissions, reviews, discounts, marketing, settings, profile
- Admin rules: customers are separate from staff users; customer passwords/roles are not managed from admin user controls
- Store settings: branding/logo, contact/social, policies, delivery/payment/SEO settings
- Uploads: Cloudinary in production when configured; local `/public/uploads` fallback in development

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Create env file:
   ```bash
   cp .env.example .env
   ```
   (PowerShell: `Copy-Item .env.example .env`)
3. Set required env vars (see below).
4. Generate Prisma client:
   ```bash
   npx prisma generate
   ```
5. Apply migrations:
   ```bash
   npx prisma migrate deploy
   ```
6. Seed baseline data (idempotent):
   ```bash
   npx prisma db seed
   ```
7. Start dev server:
   ```bash
   npm run dev
   ```

## Environment
See `.env.example`. Never commit real secrets.

Required:
- `DATABASE_URL` - PostgreSQL connection string
- `AUTH_SECRET` - long random secret for app session JWT signing

Common:
- `NEXT_PUBLIC_SITE_URL` - public site URL (metadata/sitemap/robots)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` - production image uploads

Seed-only (optional; creates initial admin/manager users when running seed):
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- `MANAGER_EMAIL`, `MANAGER_PASSWORD`

Optional Neon Auth (customer Google/email-code sign-in):
- `NEON_AUTH_BASE_URL` - Neon Auth URL (e.g. `https://<endpoint>.neonauth.../neondb/auth`)
- `NEON_AUTH_JWKS_URL` - Neon Auth JWKS URL
- `NEON_AUTH_COOKIE_SECRET` - random secret used by Neon Auth server SDK cookie handling

Neon Auth notes:
- Existing admin/staff login remains the app's custom email/password flow.
- Google/email-code sign-in is intended for customer accounts and is synced into the app session via `/api/auth/neon/sync`.
- For Vercel, set the same Neon Auth env vars in Project Settings and redeploy.

## Scripts / Verification
Useful scripts (run with app server on port 3100 when HTTP tests are needed):

```bash
npx tsx scripts/verify-seed.ts
npx tsx scripts/test-auth.ts
npx tsx scripts/test-admin.ts
npx tsx scripts/test-shop.ts
npx tsx scripts/test-cart.ts
npx tsx scripts/test-orders.ts
npx tsx scripts/test-settings.ts
npx tsx scripts/test-uploads.ts
npx tsc --noEmit
npm run build
```

Additional test scripts exist in `scripts/` (discounts, reviews, marketing, payments, wishlist/order ops, etc.).

## Catalog / Seed Notes
- Baseline seed is idempotent and creates core roles/permissions/settings/categories and (optionally) admin/manager users.
- The project also includes larger catalog seeding scripts (`scripts/seed-catalog.js`, `scripts/fix-seeded-images.js`) for bulk product generation/import workflows.
- Do not use destructive DB reset/cleanup commands against shared Neon data.

## Deploy
- Set production env vars (`DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, and upload/Neon Auth vars as needed).
- Run `npx prisma migrate deploy`.
- Run `npx prisma db seed` only when you intentionally want baseline seed behavior.
- Build/start:
  ```bash
  npm run build
  npm run start
  ```

## Notes
- Money is stored as integer UGX.
- Admin APIs enforce server-side permission checks (`requirePermission`).
- Baseline seed reference (default seed): users=2 (if seed admin/manager env vars are set), categories=8, products=12, variants=28, orders=1, orderItems=2.
