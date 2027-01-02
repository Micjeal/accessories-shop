import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { getStoreSettings } from "@/lib/settings";
import { StoreLogo } from "@/components/store-logo";
import type { AdminNavItem } from "@/components/admin/admin-nav";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Admin | Accessories Shop",
};

export const instant = false;

function getGreeting(name: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Africa/Kampala",
    }).format(new Date()),
  );
  const salutation = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const firstName =
    parts.length === 0
      ? "there"
      : parts[0].toLowerCase() === "shop" && parts.length > 1
        ? name.trim()
        : parts[0];
  return `${salutation}, ${firstName}`;
}

function formatToday() {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Kampala",
  }).format(new Date());
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "U") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  if (user.role.name === "CUSTOMER") {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#FAF7F2] px-4 py-16 sm:px-6">
        <AdminForbidden message="Your account doesn't have permission to access the admin area." />
      </div>
    );
  }

  const canViewDashboard =
    hasPermission(user, "order:view") || hasPermission(user, "product:view");
  const canViewProducts = hasPermission(user, "product:view");
  const canViewOrders = hasPermission(user, "order:view");
  const canViewUsers = hasPermission(user, "user:view");
  const canCreateProduct = hasPermission(user, "product:create");
  const canViewAnalytics = hasPermission(user, "analytics:view");
  const canManageDiscounts =
    hasPermission(user, "discount:create") ||
    hasPermission(user, "discount:update") ||
    hasPermission(user, "discount:delete");
  const canModerateReviews = hasPermission(user, "review:moderate");
  const canManageMarketing = hasPermission(user, "marketing:manage");
  const canManageSettings = hasPermission(user, "settings:manage");
  const canManageRoles = hasPermission(user, "role:manage");

  const pendingOrdersCount = canViewOrders
    ? await prisma.order.count({ where: { status: "PENDING" } })
    : 0;

  const settings = await getStoreSettings().catch(() => null);
  const logoUrl = settings?.logoUrl || "/icons/logo/access-logo.jpeg";
  const storeName = settings?.storeName || "Accessories Shop";

  const items: AdminNavItem[] = [];
  if (canViewDashboard) items.push({ href: "/admin", label: "Dashboard", icon: "dashboard" });
  if (canViewOrders) items.push({ href: "/admin/orders", label: "Orders", icon: "orders", badge: pendingOrdersCount });
  if (canViewProducts) items.push({ href: "/admin/products", label: "Products", icon: "products" });
  if (canViewProducts) items.push({ href: "/admin/categories", label: "Categories", icon: "categories" });
  if (canViewProducts) items.push({ href: "/admin/inventory", label: "Inventory", icon: "inventory" });
  if (canViewProducts) items.push({ href: "/admin/stock-movements", label: "Stock Movements", icon: "inventory" });
  if (canViewUsers) items.push({ href: "/admin/users", label: "Staff Users", icon: "users" });
  if (canViewUsers) items.push({ href: "/admin/customers", label: "Customers", icon: "users" });

  const manageItems: AdminNavItem[] = [];
  if (canViewAnalytics) manageItems.push({ href: "/admin/analytics", label: "Analytics", icon: "analytics" });
  if (canViewAnalytics) manageItems.push({ href: "/admin/reports", label: "Reports", icon: "analytics" });
  if (canManageDiscounts) manageItems.push({ href: "/admin/discounts", label: "Discounts", icon: "discounts" });
  if (canModerateReviews) manageItems.push({ href: "/admin/reviews", label: "Reviews", icon: "reviews" });
  if (canManageMarketing) manageItems.push({ href: "/admin/marketing", label: "Marketing", icon: "marketing" });
  if (canManageMarketing) manageItems.push({ href: "/admin/subscribers", label: "Subscribers", icon: "marketing" });
  if (canManageSettings) manageItems.push({ href: "/admin/messages", label: "Messages", icon: "reviews" });
  if (canManageSettings) manageItems.push({ href: "/admin/returns", label: "Returns", icon: "orders" });
  if (canManageSettings) manageItems.push({ href: "/admin/audit-log", label: "Audit log", icon: "settings" });
  if (canManageSettings) manageItems.push({ href: "/admin/notifications", label: "Notifications", icon: "settings" });
  if (canManageRoles) manageItems.push({ href: "/admin/roles", label: "Roles & Permissions", icon: "roles" });
  if (canManageSettings) manageItems.push({ href: "/admin/settings", label: "Settings", icon: "settings" });

  if (items.length === 0 && manageItems.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#FAF7F2] px-4 py-16 sm:px-6">
        <AdminForbidden message="Your account doesn't have permission to access the admin area." />
      </div>
    );
  }

  return (
    <AdminShell
      items={items}
      manageItems={manageItems}
      userName={user.name}
      userRole={user.role.name}
      canCreateProduct={canCreateProduct}
      pendingOrdersCount={pendingOrdersCount}
      logoUrl={logoUrl}
      storeName={storeName}
    >
      <header className="border-b border-[#e7e1d8] bg-[#F6F3EE]/90 px-4 py-4 backdrop-blur sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <StoreLogo src={logoUrl} alt={storeName} className="h-10 w-10 rounded-full object-cover ring-1 ring-[#d8cdb8] bg-white" fallbackClassName="flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#E7D39A]" />
              <div className="min-w-0">
                <p className="font-serif text-3xl tracking-tight text-[#0A0A0A] sm:text-[2rem]">{getGreeting(user.name)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="text-sm text-stone-600">Here&apos;s what&apos;s happening with your store today.</p>
              <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#e7e1d8] bg-white px-3 py-1 text-xs text-stone-600 shadow-sm">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#8a6722]" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>
                {formatToday()}
              </span>
            </div>
              </div>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto lg:shrink-0 lg:justify-end">
            <form action="/admin/products" method="get" className="w-full sm:w-auto">
              <label htmlFor="admin-header-search" className="sr-only">Search orders, products</label>
              <div className="relative">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  id="admin-header-search"
                  name="q"
                  type="search"
                  placeholder="Search orders, products..."
                  className="h-10 w-full rounded-xl border border-[#ddd5c9] bg-white pl-9 pr-4 text-sm text-[#0A0A0A] placeholder:text-stone-400 outline-none transition focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 sm:w-[280px]"
                />
              </div>
            </form>

            {canViewOrders ? (
              <Link href="/admin/orders?status=PENDING" className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#ddd5c9] bg-white text-stone-600 transition hover:border-[#C9A24B] hover:text-[#0A0A0A]" aria-label={`Notifications${pendingOrdersCount > 0 ? `, ${pendingOrdersCount} pending orders` : ""}`}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3a5 5 0 0 0-5 5v2.5l-1.5 2.5h13L17 10.5V8a5 5 0 0 0-5-5Z"/><path d="M9 17a3 3 0 0 0 6 0"/></svg>
                {pendingOrdersCount > 0 ? (
                  <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[#C9A24B] px-1 py-0.5 text-[10px] font-semibold leading-none text-[#0A0A0A]">
                    {pendingOrdersCount}
                  </span>
                ) : null}
              </Link>
            ) : null}

            {canCreateProduct ? (
              <Link href="/admin/products/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#C9A24B] px-4 text-sm font-semibold text-[#0A0A0A] transition hover:bg-[#d8b35a]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 5v14M5 12h14"/></svg>
                Add Product
              </Link>
            ) : null}

            <Link href="/admin/profile" className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#E7D39A] transition hover:ring-2 hover:ring-[#C9A24B]/40" aria-label={`Open profile for ${user.name}`} title={user.name}>
              {initials(user.name)}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </AdminShell>
  );
}
