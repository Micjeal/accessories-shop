# DB Drift Note (OrderStatus `new_value`)

## Date
- 2026-12-29 (STEP 7 Phase C/D/E preflight)

## What was inspected
- `npx prisma migrate status`
- Live DB enum values for `"OrderStatus"` (`pg_enum` / `pg_type`)
- Live order counts by status and count of orders using `new_value`

## Findings
- `prisma migrate status` reports: **Database schema is up to date** (4 migrations found/applied).
- Live PostgreSQL `OrderStatus` enum values are:
  - `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `new_value`
- Extra value not present in Prisma schema/migration history: **`new_value`**
- Orders using `new_value`: **0** (safe; no data depends on it).
- Actual order status distribution at inspection time: `CONFIRMED=1` (only existing baseline order).

## Risk / impact
- `prisma migrate dev` is **blocked by drift** because shadow DB replay expects schema from migrations but the real DB has an extra enum value (`new_value`).
- Destructive cleanup (enum rebuild / DB reset) is **not allowed** and not needed.

## Safe procedure used for STEP 7 Phase B/C/D/E
- No DB reset.
- No destructive enum rebuild.
- No deletion/rename of existing tables/columns/data.
- For each phase migration:
  1. Update `prisma/schema.prisma` additively.
  2. Create hand-written additive SQL migration folder under `prisma/migrations/<timestamp>_<name>/migration.sql`.
  3. Apply with `npx prisma migrate deploy`.
  4. Run `npx prisma validate`, `npx prisma generate`, `npx prisma db seed`, `npx tsx scripts/verify-seed.ts`.
  5. Run phase tests + existing test suites + `tsc` + `build`.
- This keeps the extra `new_value` enum value untouched (harmless, unused) while applying additive schema changes safely.

## Recommendation (owner decision, later)
- If desired later, reconcile the enum drift in a dedicated maintenance window with a carefully planned non-destructive approach. Do **not** do it during STEP 7 feature delivery.
