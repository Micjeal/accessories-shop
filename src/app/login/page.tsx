import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Login | Accessories Shop",
};

function LoginFormFallback() {
  return (
    <div className="w-full max-w-md rounded-[2rem] border border-[#e7e1d8] bg-white p-7 shadow-sm sm:p-9">
      <div className="mx-auto h-8 w-40 animate-pulse rounded bg-[#efe9df]" />
      <div className="mx-auto mt-6 h-3 w-24 animate-pulse rounded bg-[#efe9df]" />
      <div className="mx-auto mt-3 h-8 w-56 animate-pulse rounded bg-[#efe9df]" />
      <div className="mt-8 space-y-4">
        <div className="h-12 w-full animate-pulse rounded-xl bg-[#f6f2ea]" />
        <div className="h-12 w-full animate-pulse rounded-xl bg-[#f6f2ea]" />
        <div className="h-12 w-full animate-pulse rounded-full bg-[#efe9df]" />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-[radial-gradient(circle_at_top,_#efe6d3,_transparent_45%),linear-gradient(180deg,_#FAF7F2,_#F3EEE7)] px-4 py-12 sm:px-6">
      <Suspense fallback={<LoginFormFallback />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}