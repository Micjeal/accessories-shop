import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPanel } from "@/components/auth/auth-panel";

export const metadata: Metadata = {
  title: "Register | Accessories Shop",
};

function AuthFallback() {
  return <div className="w-full max-w-[940px] rounded-[2rem] border border-[#E8E2D5] bg-white p-10 shadow-sm"><div className="mx-auto h-10 w-48 animate-pulse rounded bg-[#efe9df]" /></div>;
}

export default function RegisterPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-[#FAF7F0] px-4 py-10 sm:px-6 sm:py-14">
      <Suspense fallback={<AuthFallback />}>
        <AuthPanel initialMode="register" />
      </Suspense>
    </div>
  );
}
