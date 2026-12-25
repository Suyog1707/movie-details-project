import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/features/account/auth-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <div className="page-x mx-auto w-full max-w-lg py-16">
      <h1 className="mb-8 text-4xl font-bold tracking-tight">Welcome back</h1>
      <Suspense>
        <AuthForm mode="login" />
      </Suspense>
    </div>
  );
}
