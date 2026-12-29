import type { Metadata } from "next";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = {
  title: "Register | Accessories Shop",
};

export default function RegisterPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-[radial-gradient(circle_at_top,_#efe6d3,_transparent_45%),linear-gradient(180deg,_#FAF7F2,_#F3EEE7)] px-4 py-12 sm:px-6">
      <RegisterForm />
    </div>
  );
}