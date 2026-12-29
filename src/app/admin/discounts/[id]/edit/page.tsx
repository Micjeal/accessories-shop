import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { DiscountForm } from "@/components/admin/discount-form";

export const metadata: Metadata = {
  title: "Edit Discount | Admin | Accessories Shop",
};

export const instant = false;

type Props = { params: Promise<{ id: string }> };

function toDateTimeLocal(value: Date | null): string {
  if (!value) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  // Use UTC components for a stable round-trip (stored as UTC timestamps).
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}T${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}`;
}

export default async function EditDiscountPage({ params }: Props) {
  await connection();
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/admin/discounts/${id}/edit`)}`);
  if (user.role.name === "CUSTOMER") return null;

  const canUpdate = hasPermission(user, "discount:update");
  const canDelete = hasPermission(user, "discount:delete");
  if (!canUpdate && !canDelete) {
    return <AdminForbidden message="You need the discount:update permission to edit discounts." />;
  }

  const discount = await prisma.discount.findUnique({
    where: { id },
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
      _count: { select: { redemptions: true } },
    },
  });
  if (!discount) notFound();

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">Promotions</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">Edit discount</h1>
      <p className="mt-2 text-sm text-stone-600">
        <span className="font-mono font-medium text-[#0A0A0A]">{discount.code}</span> · Used {discount.usedCount}
        {discount.usageLimit != null ? ` / ${discount.usageLimit}` : ""} time{discount.usedCount === 1 ? "" : "s"}.
        {discount._count.redemptions > 0 ? " This discount has redemptions; deleting it will deactivate it instead." : ""}
      </p>
      <div className="mt-6 max-w-3xl">
        <DiscountForm
          mode="edit"
          discountId={discount.id}
          canDelete={canDelete}
          initial={{
            code: discount.code,
            description: discount.description ?? "",
            type: discount.type,
            value: String(discount.value),
            minOrderTotal: discount.minOrderTotal == null ? "" : String(discount.minOrderTotal),
            maxDiscount: discount.maxDiscount == null ? "" : String(discount.maxDiscount),
            startsAt: toDateTimeLocal(discount.startsAt),
            endsAt: toDateTimeLocal(discount.endsAt),
            usageLimit: discount.usageLimit == null ? "" : String(discount.usageLimit),
            isActive: discount.isActive,
          }}
        />
      </div>
    </div>
  );
}
