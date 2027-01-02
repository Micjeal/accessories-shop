# Features 1–5 Handoff (for Devin AI)

## Context
Project: `accessories-shop` (Next.js 16 App Router, TypeScript, Tailwind v4, Prisma 7 + PostgreSQL/Neon, `jose` + `bcryptjs` auth, role/permission admin).

This document defines the remaining work for **Features 1–5**. Another agent will handle **Features 6–10**.

## Hard constraints (must follow)
- Do **not** print or commit `.env` secrets.
- DB changes must be **additive only** (no drop/rename/delete of existing data). No destructive reset.
- Keep existing behavior working (storefront cart/auth/search/admin flows).
- Use existing patterns:
  - Auth: `src/lib/auth.ts` (`requirePermission`, `getCurrentUser`)
  - Admin API errors: `src/lib/admin-api.ts`
  - Prisma: `src/lib/db.ts`, schema in `prisma/schema.prisma`
  - Email: `src/lib/mailer.ts` (SMTP/Gmail via env; dev logs link if SMTP not configured)
- Money is integer UGX.
- For Next.js 16 request-specific APIs in server components/routes (`cookies()`, `headers()`, request URL), follow project’s existing pattern.

## Already implemented (do not redo; build on top)
### Feature 1 (partial)
- Forgot password + reset password flow:
  - `src/app/forgot-password/page.tsx`
  - `src/app/reset-password/page.tsx`, `src/app/reset-password/reset-password-form.tsx`
  - `POST /api/auth/forgot-password` (`src/app/api/auth/forgot-password/route.ts`)
  - `POST /api/auth/reset-password` (`src/app/api/auth/reset-password/route.ts`)
- Change password (logged-in):
  - `POST /api/account/password` (`src/app/api/account/password/route.ts`)
  - UI in `src/app/account/profile/page.tsx`
- Email verification (basic):
  - `POST /api/auth/verify-email` (`src/app/api/auth/verify-email/route.ts`)
  - `/verify-email` page (`src/app/verify-email/*`)
  - `POST /api/auth/resend-verification` (`src/app/api/auth/resend-verification/route.ts`)
  - Register creates verification token and attempts to send email (`src/app/api/auth/register/route.ts`)
- Session invalidation after password change/reset:
  - `User.passwordChangedAt` checked in `src/lib/auth.ts`
- Basic rate limiting:
  - `src/lib/rate-limit.ts` used in login/register/forgot/reset/resend-verification
- Login UX updates:
  - Google sign-in requires explicit “Continue” click after callback (no auto-sync)
  - Email-code flow is email-first

### Feature 2 (partial)
- Admin customer detail page:
  - `src/app/admin/customers/[id]/page.tsx` (basic profile, totals, addresses, recent orders)
- “Open customer page” link in users/customers action menu:
  - `src/components/admin/users-manager.tsx`

### Feature 3 (partial)
- Category CRUD API:
  - `src/app/api/admin/categories/route.ts`
  - `src/app/api/admin/categories/[id]/route.ts`
- Admin categories page:
  - `src/app/admin/categories/page.tsx`
- Admin nav/layout includes Categories:
  - `src/components/admin/admin-nav.tsx`
  - `src/app/admin/layout.tsx`

### Feature 4/8 (small slice)
- Orders CSV export:
  - `GET /api/admin/orders/export` (`src/app/api/admin/orders/export/route.ts`)
  - Export button in `src/app/admin/orders/page.tsx`

## Feature 1 — Remaining (Auth & account security)
### Goal
Make auth production-safe for customers and staff.

### Remaining tasks
1. **Email verification enforcement policy (clear UX)**
   - Decide and implement consistent behavior:
     - New registered users: unverified until they confirm email.
     - Existing users: already marked verified by migration.
   - Add UI to show verification status:
     - On account profile (verified/unverified badge)
     - On login/register flow when relevant (friendly message)
   - Add “Resend verification email” button (uses `/api/auth/resend-verification`).
   - Prevent confusing states (if verified, hide resend).

2. **Admin/staff reset/invite UX**
   - Add admin action for staff users: “Send password reset link” (reuses forgot-password logic) OR “Generate reset link” shown to admin (dev-safe).
   - Keep rule: admin must not set customer password directly (already enforced).
   - If implementing “set temp password” for staff, force password change later (optional but preferred).

3. **Session/device management (minimal)**
   - Current auth is stateless JWT cookie.
   - Minimal acceptable implementation:
     - Add “Log out other sessions” by bumping `passwordChangedAt` (or tokenVersion field additive).
     - Add UI button in account/admin profile.
   - Better implementation (if time): session table with revoke support.

4. **Persistent rate limiting / lockout**
   - Replace/augment in-memory limiter (`src/lib/rate-limit.ts`) with DB-backed or durable store (additive table) for production.
   - Add per-email + per-IP limits for login/forgot/reset/verify/resend.
   - Add temporary lockout after repeated failed logins (safe thresholds).

5. **Optional admin 2FA (can be phase 2)**
   - Not required for MVP, but leave TODO hooks/design.
   - If implemented: TOTP for admin/staff roles only.

### Acceptance criteria
- New user registers -> receives verification email (or dev log link) -> verifies -> account marked verified.
- Password reset and password change invalidate old sessions.
- Rate limits return clear `429` errors.
- No customer password can be set by admin.

## Feature 2 — Remaining (Admin customer management)
### Goal
Give admins a usable customer operations view.

### Remaining tasks
1. **Customer detail enhancements** (`/admin/customers/[id]`)
   - Add status actions (activate/deactivate) using existing user update API (respect existing guards).
   - Add “Resend verification” / “Send reset link” actions where appropriate (admin-safe).
   - Show more customer stats: last order date, average order value, order count by status.
   - Add pagination or “View all orders” link filtered by customer.

2. **Admin internal customer notes (additive schema)**
   - Add model (example): `CustomerNote` (id, customerId, authorUserId, note, createdAt).
   - Admin UI: list/add notes on customer detail page.
   - Permissions: require `user:view` to read, `user:update` (or dedicated permission) to add.

3. **Customer list improvements**
   - Add quick link to detail page in table row (not only action menu).
   - Add filters: active/inactive, verified/unverified, has orders.

### Acceptance criteria
- Admin can open a customer, see full context, and take safe actions.
- Notes are auditable (author + timestamp) and additive only.

## Feature 3 — Remaining (Catalog management)
### Goal
Admins can manage catalog without manual DB edits.

### Remaining tasks
1. **Category reorder/sort**
   - Add additive `sortOrder` (or `position`) to `Category`.
   - UI reorder controls (up/down is enough; drag/drop optional).
   - Storefront category ordering should respect sort order.

2. **Bulk product actions**
   - Bulk select on admin products list.
   - Actions: activate/deactivate, assign category, mark featured/unfeatured.
   - API endpoint for bulk operations (permission-checked).

3. **CSV import/export (products/categories)**
   - Export products/categories CSV.
   - Import CSV (validate rows, dry-run preview preferred).
   - Never delete existing data on import; upsert only if explicitly chosen.

4. **Variant/stock management improvements**
   - Better variant editor (size/color/stock/price/image).
   - Low-stock threshold input (additive field) or default threshold constant.

5. **Media reuse**
   - Simple media picker showing previously uploaded images (from existing product images/uploads).

### Acceptance criteria
- Categories/products can be managed from admin UI.
- Bulk actions are permission-checked and safe.
- Imports are validated and non-destructive.

## Feature 4 — Remaining (Orders & fulfillment)
### Goal
Make order processing operationally complete.

### Remaining tasks
1. **Order timeline**
   - Use existing `OrderStatusHistory` (or equivalent) to show status changes timeline in admin order detail.
   - Show who changed status and when.

2. **Payment/fulfillment fields (additive)**
   - Add fields as needed: `trackingNumber`, `courier`, `deliveryNote`, `cancelReason`, `refundAmount`, `refundedAt`.
   - Admin UI to edit/view these fields.

3. **Cancel/refund workflow**
   - Safe status transitions (validate allowed transitions).
   - Refund/cancel actions with reason.
   - Optional restock on cancel (explicit checkbox).

4. **Invoice/receipt**
   - Printable admin/customer order view (simple print stylesheet/page).

5. **Order filters/search**
   - Admin orders filter by date range, payment status, customer name/phone/order number.

### Acceptance criteria
- Admin can track, fulfill, cancel/refund, and print orders.
- Status/payment changes are visible in timeline.

## Feature 5 — Remaining (Store content / CMS)
### Goal
Allow non-code content updates.

### Remaining tasks
1. **Homepage banners/sections manager**
   - Additive model for banners/sections (title, image, link, active, sortOrder, startsAt/endsAt optional).
   - Admin CRUD UI.
   - Storefront reads active banners.

2. **Navigation/menu controls**
   - Manage featured nav links/categories in admin (or via settings).
   - Keep fallback to current behavior if no config.

3. **Policy preview**
   - Admin settings/policy editor preview before save/publish.

4. **Announcements/promos polish**
   - Scheduling and active toggle support (if not already present).

### Acceptance criteria
- Admin can update homepage promo content without code changes.
- Storefront renders CMS content safely with fallbacks.

## Suggested implementation order (1–5)
1. Finish Feature 1 (verification UX + session/rate-limit hardening)
2. Finish Feature 2 (customer detail + notes)
3. Finish Feature 3 (category reorder + bulk product actions)
4. Finish Feature 4 (order timeline + tracking/refund)
5. Finish Feature 5 (banner/CMS)

## QA checklist (minimum)
- `npx tsc --noEmit`
- `npm run build`
- Auth: register -> verify email -> login -> forgot/reset -> change password -> old session invalidated
- Admin: categories CRUD, customer detail, order export, permission checks
- No secrets in logs/commits

---

## Prompt for Devin AI (copy/paste)

You are working in the `accessories-shop` Next.js 16 + Prisma repo.

Build the remaining **Features 1–5** described in `docs/FEATURES-1-5-DEVIN.md`.

### Rules
- Do not read or expose `.env` secrets.
- DB/schema changes must be additive only (no destructive migrations, no drops/renames deleting data).
- Preserve existing storefront/admin behavior.
- Reuse existing auth/permissions/admin patterns (`src/lib/auth.ts`, `src/lib/admin-api.ts`, Prisma).
- Keep changes type-safe and run `npx tsc --noEmit`.

### What is already done (do not redo)
- Basic forgot/reset password flow, verification endpoints/pages, resend verification endpoint, change-password endpoint/UI, passwordChangedAt session invalidation, basic rate limiting, SMTP mailer (`src/lib/mailer.ts`).
- Basic admin customer detail page and categories CRUD page/API.
- Orders CSV export.

### Deliverables
1. Complete remaining Feature 1-5 items from this doc.
2. Add any additive Prisma migrations needed.
3. Add/update admin/customer UI and APIs.
4. Run checks (`npx tsc --noEmit`, and `npm run build` if feasible).
5. Provide a concise summary of files changed, migrations added, and any manual setup steps.

Start by reading `docs/FEATURES-1-5-DEVIN.md`, then inspect existing implementations listed above, then implement in the suggested order (1 -> 5).
