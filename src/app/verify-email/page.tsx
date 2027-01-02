import { Suspense } from "react";
import { VerifyEmailForm } from "./verify-email-form";

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="min-h-[70vh] bg-[#FAF7F0] px-4 py-12"><div className="mx-auto w-full max-w-md rounded-3xl border border-[#E8E2D5] bg-white p-8 text-sm text-stone-500">Loading...</div></main>}>
      <VerifyEmailForm />
    </Suspense>
  );
}
