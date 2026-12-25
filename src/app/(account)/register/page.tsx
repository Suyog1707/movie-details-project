import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/features/account/auth-form";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return (
    <div className="page-x mx-auto w-full max-w-lg py-16">
      <h1 className="mb-3 text-4xl font-bold tracking-tight">Create your account</h1>
      <p className="mb-8 text-ink-soft">Save titles, pick up where you stopped, and host watch parties.</p>
      <Suspense>
        <AuthForm mode="register" />
      </Suspense>
    </div>
  );
}
