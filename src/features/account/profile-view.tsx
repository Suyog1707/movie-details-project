"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, TextArea } from "@/components/ui/field";
import { request } from "@/lib/fetcher";
import { passwordSchema, profileSchema } from "@/shared/schemas";
import type { PublicUser } from "@/shared/types";
import { RequireLogin } from "./require-login";
import { useForm } from "./use-form";
import { useUser } from "./user-provider";

export function ProfileView() {
  return (
    <RequireLogin reason="Your profile is only visible to you.">
      {(user) => (
        <div className="page-x mx-auto grid w-full max-w-3xl gap-12 py-12">
          <header className="flex items-center gap-5">
            <Avatar name={user.displayName} seed={user.id} className="size-20 text-3xl" />
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold tracking-tight">{user.displayName}</h1>
              <p className="truncate text-ink-mute">@{user.userName}</p>
            </div>
          </header>
          <DetailsForm user={user} />
          <PasswordForm />
        </div>
      )}
    </RequireLogin>
  );
}

function DetailsForm({ user }: { user: PublicUser }) {
  const { setUser } = useUser();
  const [saved, setSaved] = useState(false);
  const form = useForm(profileSchema, async (values) => {
    setSaved(false);
    const data = await request<{ user: PublicUser }>("/api/me", { method: "PATCH", body: values });
    setUser(data.user);
    setSaved(true);
  });
  return (
    <form onSubmit={form.onSubmit} noValidate className="grid gap-5">
      <h2 className="text-xl font-semibold">Your details</h2>
      <FormMessage tone={form.message ? "error" : "success"}>
        {form.message || (saved && "Details saved.")}
      </FormMessage>
      <Field label="Display name" name="displayName" defaultValue={user.displayName} error={form.errors.displayName} />
      <TextArea label="Bio" name="bio" defaultValue={user.bio} hint="Up to 300 characters." error={form.errors.bio} />
      <Button type="submit" disabled={form.pending} className="justify-self-start">
        {form.pending ? "Saving…" : "Save details"}
      </Button>
    </form>
  );
}

function PasswordForm() {
  const [saved, setSaved] = useState(false);
  const form = useForm(passwordSchema, async (values, element) => {
    setSaved(false);
    await request("/api/me/password", { method: "PUT", body: values });
    element.reset();
    setSaved(true);
  });
  return (
    <form onSubmit={form.onSubmit} noValidate className="grid gap-5 border-t border-line pt-10">
      <h2 className="text-xl font-semibold">Change password</h2>
      <FormMessage tone={form.message ? "error" : "success"}>
        {form.message || (saved && "Password changed. Other devices were logged out.")}
      </FormMessage>
      <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" error={form.errors.currentPassword} />
      <Field label="New password" name="newPassword" type="password" autoComplete="new-password" hint="At least 8 characters." error={form.errors.newPassword} />
      <Button type="submit" variant="secondary" disabled={form.pending} className="justify-self-start">
        {form.pending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
