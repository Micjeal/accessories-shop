import type { Metadata } from "next";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { prisma } from "@/lib/db";
import { CheckoutView } from "./checkout-view";

export const metadata: Metadata = {
  title: "Checkout | Accessories Shop",
};

export const instant = false;

export default async function CheckoutPage() {
  await connection();
  const user = await getCurrentUser();
  const settings = await getStoreSettings();
  const addresses = user ? await prisma.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }) : [];

  return (
    <CheckoutView
      defaultName={user?.name ?? ""}
      defaultPhone={user?.phone ?? ""}
      accountEmail={user?.email ?? null}
      deliveryFee={settings.deliveryFee}
      deliveryKampalaFee={settings.deliveryKampalaFee}
      deliveryUpcountryFee={settings.deliveryUpcountryFee}
      freeDeliveryThreshold={settings.freeDeliveryThreshold}
      deliveryNote={settings.deliveryNote}
      estimatedDeliveryDays={settings.estimatedDeliveryDays}
      paymentInstructions={settings.paymentInstructions}
      codEnabled={settings.codEnabled}
      mtnNumber={settings.mtnNumber}
      mtnName={settings.mtnName}
      airtelNumber={settings.airtelNumber}
      airtelName={settings.airtelName}
      savedAddresses={addresses.map((a) => ({ id: a.id, label: a.label, fullName: a.fullName, phone: a.phone, city: a.city, area: a.area, addressLine: a.addressLine, isDefault: a.isDefault }))}
    />
  );
}
