# Accessories Shop

Next.js 16 (App Router) + TypeScript + Tailwind v4 + Prisma/PostgreSQL accessories e-commerce app (Uganda, UGX integers).

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy env file and set values:
   ```bash
   cp .env.example .env
   ```
3. Generate Prisma client:
   ```bash
   npx prisma generate
   ```
4. Apply migrations:
   ```bash
   npx prisma migrate deploy
   ```
5. Seed baseline data (idempotent):
   ```bash
   npx prisma db seed
   ```
6. Start dev server:
   ```bash
   npm run dev
   ```

## Environment
See `.env.example`. Never commit real secrets.

## Tests / Verification
Run with a dev server on port 3100 when HTTP tests are needed:
```bash
npx tsx scripts/test-auth.ts
npx tsx scripts/test-shop.ts
npx tsx scripts/test-cart.ts
npx tsx scripts/test-orders.ts
npx tsx scripts/test-admin.ts
npx tsx scripts/test-discounts.ts
npx tsx scripts/test-reviews.ts
npx tsx scripts/test-marketing.ts
npx tsx scripts/test-settings.ts
npx tsx scripts/test-uploads.ts
npx tsx scripts/test-payments.ts
npx tsx scripts/verify-seed.ts
npx tsc --noEmit
npm run build
```

## Deploy
- Set production env vars (`DATABASE_URL`, `JWT_SECRET`, `NEXT_PUBLIC_SITE_URL`).
- Run `npx prisma migrate deploy` and `npx prisma db seed`.
- Build with `npm run build` and start with `npm run start`.

## Notes
- Money is stored as integer UGX.
- Admin APIs enforce server-side permission checks (`requirePermission`).
- Baseline counts (seed): users=2, products=12, orders=1, orderItems=2, categories=8, variants=28.
