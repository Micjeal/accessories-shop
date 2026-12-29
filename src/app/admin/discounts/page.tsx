import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { formatUGX } from "@/lib/format";

export const metadata: Metadata = {
  title: "Admin Discounts | Accessories Shop",
};

export const instant = false;

type Props = {
  searchParams: Promise<{ saved?: string; deleted?: string }>;
};

function formatDate(value: Date | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-UG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Kampala",
  }).format(value);
}

function discountValueLabel(type: "PERCENT" | "FIXED", value: number): string {
  return type === "PERCENT" ? `${value}%` : formatUGX(value);
}

function statusLabel(discount: {
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
}) {
  const now = new Date();
  if (!discount.isActive) return { label: "Inactive", className: "bg-stone-100 text-stone-700" };
  if (discount.startsAt && now < discount.startsAt) return { label: "Scheduled", className: "bg-sky-100 text-sky-800" };
  if (discount.endsAt && now > discount.endsAt) return { label: "Expired", className: "bg-amber-100 text-amber-800" };
  if (discount.usageLimit != null && discount.usedCount >= discount.usageLimit) return { label: "Limit reached", className: "bg-red-100 text-red-700" };
  return { label: "Active", className: "bg-emerald-100 text-emerald-800" };
}

export default async function AdminDiscountsPage({ searchParams }: Props) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/discounts");
  if (user.role.name === "CUSTOMER") return null;

  const canCreate = hasPermission(user, "discount:create");
  const canUpdate = hasPermission(user, "discount:update");
  const canDelete = hasPermission(user, "discount:delete");
  // View gate: any discount management permission can access this page.
  // Actions are still gated individually (create/update/delete).
  const canView = canCreate || canUpdate || canDelete;
  if (!canView) {
    return <AdminForbidden message="You need discount:create or discount:update permission to view discounts." />;
  }

  const params = await searchParams;
  const notice = params.saved === "1" ? "Discount saved." : params.deleted === "1" ? "Discount deleted." : null;

  const discounts = await prisma.discount.findMany({
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      code: true,
      description: true,
      type: true,
      value: true,
      minOrderTotal: true,
      maxDiscount: true,
      startsAt: true,
      endsAt: true,
      usageLimit: true,
      usedCount: true,
      isActive: true,
      createdAt: true,
      _count: { select: { redemptions: true } },
    },
  });

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">Promotions</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">Discounts</h1>
          <p className="mt-2 text-sm text-stone-600">
            {discounts.length} {discounts.length === 1 ? "discount code" : "discount codes"}. Deleting a used discount deactivates it instead to preserve order history.
          </p>
        </div>
        {canCreate ? (
          <Link href="/admin/discounts/new" className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]">
            + New discount
          </Link>
        ) : null}
      </header>

      {notice ? (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
            <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Value</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Usage</th>
                <th className="px-4 py-3 font-medium">Window</th>
                <th className="px-4 py-3 font-medium">Min order</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9df]">
              {discounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-stone-500">
                    No discount codes yet. {canCreate ? "Create one to offer a promotion at checkout." : ""}
                  </td>
                </tr>
              ) : (
                discounts.map((discount) => {
                  const status = statusLabel(discount);
                  return (
                    <tr key={discount.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-mono text-sm font-semibold text-[#0A0A0A]">{discount.code}</p>
                        {discount.description ? <p className="mt-1 max-w-xs text-xs text-stone-500">{discount.description}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-stone-800">
                        <p className="font-medium">{discountValueLabel(discount.type, discount.value)}</p>
                        {discount.type === "PERCENT" && discount.maxDiscount != null ? (
                          <p className="mt-1 text-xs text-stone-500">Cap {formatUGX(discount.maxDiscount)}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${status.className}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-stone-700">
                        {discount.usedCount}
                        {discount.usageLimit != null ? ` / ${discount.usageLimit}` : " / ∞"}
                        <p className="mt-1 text-xs text-stone-500">{discount._count.redemptions} redemption{discount._count.redemptions === 1 ? "" : "s"}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        <p>From: {formatDate(discount.startsAt)}</p>
                        <p className="mt-1">To: {formatDate(discount.endsAt)}</p>
                      </td>
                      <td className="px-4 py-3 text-stone-700">
                        {discount.minOrderTotal != null ? formatUGX(discount.minOrderTotal) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {(canUpdate || canDelete) ? (
                          <Link href={`/admin/discounts/${discount.id}/edit`} className="inline-flex rounded-lg border border-[#d8d0c2] px-3 py-1.5 text-xs font-medium text-[#0A0A0A] hover:border-[#0A0A0A]">
                            {canUpdate ? "Edit" : "View"}
                          </Link>
                        ) : (
                          <span className="text-xs text-stone-400">No access</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
