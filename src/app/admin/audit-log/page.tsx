import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";

export const instant = false;

export default async function AdminAuditLogPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/audit-log");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "settings:manage")) return <AdminForbidden message="You need settings:manage permission." />;

  let loadError = false;
  const items = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 }).catch(() => { loadError = true; return [] as any[]; });

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Audit log</h1>
        <p className="mt-2 text-sm text-stone-600">Recent admin/system actions (when recorded).</p>
      </header>
      {loadError ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">This feature needs the migration <code>prisma/migrations/20270102003000_features_6_10.sql</code> to be run in Neon SQL.</p> : null}
      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">When</th><th className="py-2 pr-4">Actor</th><th className="py-2 pr-4">Action</th><th className="py-2 pr-4">Entity</th></tr></thead>
            <tbody>
              {items.length === 0 ? <tr><td colSpan={4} className="py-4 text-stone-500">No audit entries yet.</td></tr> : items.map((a: any) => (
                <tr key={a.id} className="border-b border-[#f1ece4]">
                  <td className="py-3 pr-4 text-stone-600">{new Date(a.createdAt).toLocaleString()}</td>
                  <td className="py-3 pr-4 text-stone-700">{a.actorEmail || a.actorUserId || "System"}</td>
                  <td className="py-3 pr-4 font-medium text-[#0A0A0A]">{a.action}</td>
                  <td className="py-3 pr-4 text-stone-600">{a.entityType}{a.entityId ? ` (${a.entityId.slice(0,8)})` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
