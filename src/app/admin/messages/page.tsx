import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";

export const instant = false;

export default async function AdminMessagesPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/messages");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "settings:manage")) return <AdminForbidden message="You need settings:manage permission." />;

  let loadError = false;
  const items = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 200 }).catch(() => { loadError = true; return [] as any[]; });

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Messages / Support inbox</h1>
        <p className="mt-2 text-sm text-stone-600">Contact form messages and support requests.</p>
      </header>
      {loadError ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">This feature needs the migration <code>prisma/migrations/20270102003000_features_6_10.sql</code> to be run in Neon SQL.</p> : null}
      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="space-y-3">
          {items.length === 0 ? <p className="text-sm text-stone-500">No messages yet.</p> : items.map((m: any) => (
            <article key={m.id} className="rounded-xl border border-[#ece7de] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-[#0A0A0A]">{m.name} <span className="font-normal text-stone-500">&lt;{m.email}&gt;</span></p>
                  <p className="mt-1 text-xs text-stone-500">{m.phone || "No phone"} · {new Date(m.createdAt).toLocaleString()} · {m.status}</p>
                </div>
                {m.subject ? <p className="text-sm font-medium text-stone-700">{m.subject}</p> : null}
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm text-stone-700">{m.message}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
