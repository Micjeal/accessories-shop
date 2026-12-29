import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { ReviewModerationActions } from "@/components/admin/review-moderation-actions";

export const metadata: Metadata = {
  title: "Admin Reviews | Accessories Shop",
};

export const instant = false;

type Props = { searchParams: Promise<{ status?: string }> };

const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
type Status = (typeof STATUSES)[number];
function isStatus(v: string | undefined): v is Status {
  return !!v && (STATUSES as readonly string[]).includes(v);
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-UG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Kampala" }).format(value);
}

function statusClass(status: string) {
  if (status === "APPROVED") return "bg-emerald-100 text-emerald-800";
  if (status === "REJECTED") return "bg-red-100 text-red-700";
  return "bg-amber-100 text-amber-800";
}

export default async function AdminReviewsPage({ searchParams }: Props) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/reviews");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "review:moderate")) {
    return <AdminForbidden message="You need the review:moderate permission to manage reviews." />;
  }

  const params = await searchParams;
  const statusFilter = isStatus(params.status) ? params.status : undefined;

  const reviews = await prisma.review.findMany({
    where: statusFilter ? { status: statusFilter } : undefined,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
    select: {
      id: true,
      rating: true,
      title: true,
      comment: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      orderId: true,
      product: { select: { name: true, slug: true } },
      user: { select: { name: true, email: true } },
    },
  });

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">Moderation</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">Reviews</h1>
          <p className="mt-2 text-sm text-stone-600">Approve, reject, or delete customer product reviews. Only approved reviews appear on the storefront.</p>
        </div>
      </header>

      <div className="mt-5 flex flex-wrap gap-2">
        {[{ label: "All", value: "" }, ...STATUSES.map((s) => ({ label: s[0] + s.slice(1).toLowerCase(), value: s }))].map((f) => {
          const active = (statusFilter ?? "") === f.value;
          const href = f.value ? `/admin/reviews?status=${f.value}` : "/admin/reviews";
          return (
            <Link key={f.label} href={href} className={`rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] ${active ? "bg-[#0A0A0A] text-white" : "border border-[#d8d0c2] bg-white text-stone-700 hover:border-[#0A0A0A]"}`}>
              {f.label}
            </Link>
          );
        })}
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
            <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Rating</th>
                <th className="px-4 py-3 font-medium">Review</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9df]">
              {reviews.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-stone-500">No reviews found for this filter.</td>
                </tr>
              ) : (
                reviews.map((review) => (
                  <tr key={review.id} className="align-top">
                    <td className="px-4 py-3">
                      <Link href={`/product/${review.product.slug}`} className="font-medium text-[#0A0A0A] underline decoration-[#d8d0c2] underline-offset-2 hover:decoration-[#C9A24B]">
                        {review.product.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-stone-700">
                      <p className="font-medium text-[#0A0A0A]">{review.user.name}</p>
                      <p className="mt-1 text-xs text-stone-500">{review.user.email}</p>
                      {review.orderId ? <p className="mt-1 text-xs text-emerald-700">Verified purchase</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[#C9A24B]" aria-hidden="true">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                      <p className="mt-1 text-xs text-stone-500">{review.rating}/5</p>
                    </td>
                    <td className="max-w-sm px-4 py-3 text-stone-700">
                      {review.title ? <p className="font-medium text-[#0A0A0A]">{review.title}</p> : null}
                      <p className="mt-1 whitespace-pre-line text-xs leading-5 text-stone-600">{review.comment}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${statusClass(review.status)}`}>{review.status}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-500">{formatDate(review.createdAt)}</td>
                    <td className="px-4 py-3"><ReviewModerationActions reviewId={review.id} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
