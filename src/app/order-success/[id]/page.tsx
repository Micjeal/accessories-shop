import type { Metadata } from "next";
import { connection } from "next/server";
import { OrderSuccessView } from "./order-success-view";

export const metadata: Metadata = {
  title: "Order Confirmed | Accessories Shop",
  robots: { index: false, follow: false },
};

export const instant = false;

type OrderSuccessPageProps = {
  params: Promise<{ id: string }>;
};

export default async function OrderSuccessPage({ params }: OrderSuccessPageProps) {
  await connection();
  const { id } = await params;

  return <OrderSuccessView orderId={id} />;
}
