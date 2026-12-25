"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage } from "@/components/ui/field";
import { request } from "@/lib/fetcher";
import type { PlayableMedia } from "@/shared/episodes";
import { rememberCreated } from "./just-created";

/** Names a new party, sets its password if it is private, and opens it. */
export function RoomForm({ media, title }: { media: PlayableMedia; title: string }) {
  const router = useRouter();
  const [name, setName] = useState(title);
  const [isPrivate, setPrivate] = useState(false);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function create(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const { code } = await request<{ code: string }>("/api/parties", {
        method: "POST",
        body: { ...media, name: name.trim(), ...(isPrivate ? { password } : {}) },
      });
      rememberCreated(code);
      router.push(`/party/${code}`);
    } catch (reason) {
      setError((reason as Error).message);
      setPending(false);
    }
  }

  return (
    <form onSubmit={create} className="grid gap-4">
      <Field
        label="Room name"
        hint="This is the name others see."
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <label className="flex min-h-11 cursor-pointer gap-3 rounded-lg p-2 hover:bg-white/6">
        <input
          type="checkbox"
          checked={isPrivate}
          onChange={(event) => setPrivate(event.target.checked)}
          className="mt-1 size-4 accent-brand"
        />
        <span>
          <span className="block text-sm font-medium">Make room private</span>
          <span className="block text-sm text-ink-mute">Private rooms need a password to join.</span>
        </span>
      </label>
      {isPrivate && (
        <Field
          label="Room password"
          type="password"
          autoComplete="new-password"
          required
          minLength={4}
          maxLength={64}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      )}
      <FormMessage>{error}</FormMessage>
      <Button type="submit" variant="brand" disabled={pending} className="justify-self-start">
        {pending ? "Creating party" : "Create party"}
      </Button>
    </form>
  );
}
