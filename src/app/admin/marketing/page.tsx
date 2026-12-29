import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { MarketingManager } from "@/components/admin/marketing-manager";

export const metadata: Metadata = { title: "Admin Marketing | Accessories Shop" };
export const instant = false;

export default async function AdminMarketingPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/marketing");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "marketing:manage")) {
    return <AdminForbidden message="You need the marketing:manage permission to manage marketing." />;
  }

  const [banners, subscribers] = await Promise.all([
    prisma.banner.findMany({ orderBy: [{ position: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }] }),
    prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
  ]);

  return (
    <div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">Marketing</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">Banners & Newsletter</h1>
        <p className="mt-2 text-sm text-stone-600">Manage home hero/promo banners and newsletter subscribers. No fake metrics; this shows real subscriber records only.</p>
      </header>
      <div className="mt-6">
        <MarketingManager
          initialBanners={banners.map((b) => ({ ...b, startsAt: b.startsAt?.toISOString() ?? null, endsAt: b.endsAt?.toISOString() ?? null }))}
          initialSubscribers={subscribers.map((s) => ({ id: s.id, email: s.email, isActive: s.isActive, createdAt: s.createdAt.toISOString() }))}
        />
      </div>
    </div>
  );
}
