import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { DiscountForm } from "@/components/admin/discount-form";

export const metadata: Metadata = {
  title: "New Discount | Admin | Accessories Shop",
};

export const instant = false;

export default async function NewDiscountPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/discounts/new");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "discount:create")) {
    return <AdminForbidden message="You need the discount:create permission to create discounts." />;
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">Promotions</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">New discount</h1>
      <p className="mt-2 text-sm text-stone-600">Create a discount code. The checkout validates and applies it server-side from database prices.</p>
      <div className="mt-6 max-w-3xl">
        <DiscountForm
          mode="create"
          initial={{
            code: "",
            description: "",
            type: "PERCENT",
            value: "",
            minOrderTotal: "",
            maxDiscount: "",
            startsAt: "",
            endsAt: "",
            usageLimit: "",
            isActive: true,
          }}
        />
      </div>
    </div>
  );
}
