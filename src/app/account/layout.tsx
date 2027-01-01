import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { AccountNav } from "@/components/account/account-nav";

export const instant = false;

async function AccountNavSlot() {
  const user = await getCurrentUser();
  return <AccountNav email={user?.email ?? ""} />;
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-[#FAF7F0]">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)] md:gap-8">
          <Suspense fallback={<><div className="mb-6 flex gap-2 md:hidden"><div className="h-10 w-20 animate-pulse rounded-full bg-[#ece6da]" /><div className="h-10 w-20 animate-pulse rounded-full bg-[#ece6da]" /><div className="h-10 w-24 animate-pulse rounded-full bg-[#ece6da]" /></div><div className="hidden md:block rounded-[20px] border border-[#E8E2D5] bg-white p-4 h-64 animate-pulse" /></>}>
            <AccountNavSlot />
          </Suspense>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
