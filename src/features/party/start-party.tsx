"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { PiUsersThreeFill } from "react-icons/pi";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { useUser } from "@/features/account/user-provider";
import { request } from "@/lib/fetcher";
import { loginHref } from "@/lib/safe-next";
import type { PlayableMedia } from "@/shared/episodes";
import { rememberCreated } from "./just-created";

const CHOICES = [
  { isPublic: false, label: "Private", hint: "Only people with the link can find it." },
  { isPublic: true, label: "Public", hint: "Anyone logged in can find it on the Party page." },
];

/** The "Watch party" button. It opens a small form in place. */
export function StartParty({ media, title }: { media: PlayableMedia; title: string }) {
  const { user } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const panel = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  // On a short screen the form would open below the edge.
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  async function create() {
    setPending(true);
    setError("");
    try {
      const { code } = await request<{ code: string }>("/api/parties", { method: "POST", body: { ...media, isPublic } });
      rememberCreated(code);
      router.push(`/party/${code}`);
    } catch (reason) {
      setError((reason as Error).message);
      setPending(false);
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => (user ? setOpen(!open) : router.push(loginHref(pathname)))}
      >
        <PiUsersThreeFill aria-hidden className="text-lg" /> Watch party
      </Button>
      <div ref={box} id={panel} hidden={!open} className="order-last w-full scroll-mb-24">
        <form
          className="mt-1 grid max-w-md animate-enter gap-4 rounded-panel bg-surface p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <fieldset className="grid gap-1">
            <legend className="mb-2 font-medium">Who can join your {title} party?</legend>
            {CHOICES.map((choice) => (
              <label key={choice.label} className="flex min-h-11 cursor-pointer gap-3 rounded-lg p-2 hover:bg-white/6">
                <input
                  type="radio"
                  name="visibility"
                  checked={isPublic === choice.isPublic}
                  onChange={() => setIsPublic(choice.isPublic)}
                  className="mt-1 size-4 accent-brand"
                />
                <span>
                  <span className="block text-sm font-medium">{choice.label}</span>
                  <span className="block text-sm text-ink-mute">{choice.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <FormMessage>{error}</FormMessage>
          <Button type="submit" variant="brand" disabled={pending} className="justify-self-start">
            {pending ? "Creating party" : "Create party"}
          </Button>
        </form>
      </div>
    </>
  );
}
