"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/lib/cart";

export function LogoutButton({
  variant = "light",
  className = "",
}: {
  variant?: "light" | "dark";
  className?: string;
}) {
  const router = useRouter();
  const { clearCart } = useCart();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Even on a network error, refresh so the header reflects the real session state.
    } finally {
      clearCart();
      try {
        localStorage.removeItem("accessories-shop:cart:v1");
      } catch {}
      try {
        localStorage.removeItem("wishlist_product_ids");
      } catch {}
      setPending(false);
      router.replace("/");
      router.refresh();
    }
  }

  const styles =
    variant === "dark"
      ? "border-white/15 bg-transparent text-stone-300 hover:border-[#C9A24B]/60 hover:text-white"
      : "border-[#d8d0c2] bg-transparent text-stone-700 hover:border-[#0A0A0A] hover:text-[#0A0A0A]";

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      className={`inline-flex h-10 items-center justify-center rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-60 ${styles} ${className}`.trim()}
    >
      {pending ? "Logging out..." : "Logout"}
    </button>
  );
}
