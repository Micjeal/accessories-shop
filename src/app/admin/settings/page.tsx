import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { SettingsForm } from "@/components/admin/settings-form";

export const metadata: Metadata = { title: "Admin Settings | Accessories Shop" };
export const instant = false;

export default async function AdminSettingsPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/settings");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "settings:manage")) {
    return <AdminForbidden message="You need the settings:manage permission to manage settings." />;
  }

  const settings = await getStoreSettings();

  return (
    <div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">Store</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">Settings</h1>
        <p className="mt-2 text-sm text-stone-600">Store settings are stored in the database (singleton). Delivery fee is applied server-side at checkout/order.</p>
      </header>
      <div className="mt-6">
        <SettingsForm initial={settings} />
      </div>
    </div>
  );
}
