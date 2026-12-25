"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FormMessage } from "@/components/ui/field";
import { request } from "@/lib/fetcher";
import { safeNext } from "@/lib/safe-next";
import { loginSchema, registerSchema } from "@/shared/schemas";
import { useForm } from "./use-form";
import { useUser } from "./user-provider";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { refresh } = useUser();
  const isLogin = mode === "login";

  const form = useForm(isLogin ? loginSchema : registerSchema, async (values) => {
    await request(`/api/auth/${mode}`, { method: "POST", body: values });
    await refresh();
    router.replace(next);
  });

  return (
    <form onSubmit={form.onSubmit} noValidate className="grid gap-5">
      <FormMessage>{form.message}</FormMessage>
      <Field
        label="Username"
        name="userName"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        hint={isLogin ? undefined : "At least 8 characters. Letters, numbers, dots, dashes, underscores."}
        error={form.errors.userName}
      />
      {!isLogin && (
        <Field
          label="Display name"
          name="displayName"
          autoComplete="nickname"
          hint="Friends see this name in watch parties."
          error={form.errors.displayName}
        />
      )}
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={isLogin ? "current-password" : "new-password"}
        hint={isLogin ? undefined : "At least 8 characters."}
        error={form.errors.password}
      />
      <Button type="submit" variant="brand" disabled={form.pending} className="w-full">
        {form.pending ? "One moment…" : isLogin ? "Log in" : "Create account"}
      </Button>
      <p className="text-sm text-ink-soft">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link
          href={`/${isLogin ? "register" : "login"}?next=${encodeURIComponent(next)}`}
          className="font-semibold text-ink underline underline-offset-4"
        >
          {isLogin ? "Create an account" : "Log in"}
        </Link>
      </p>
    </form>
  );
}
