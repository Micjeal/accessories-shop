import type { Metadata } from "next";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { CheckoutView } from "./checkout-view";

export const metadata: Metadata = {
  title: "Checkout | Accessories Shop",
};

export const instant = false;

export default async function CheckoutPage() {
  await connection();
  const user = await getCurrentUser();

  const settings = await getStoreSettings();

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
    />
  );
}
