"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PiCaretDownBold, PiSignOut } from "react-icons/pi";
import { useUser } from "@/features/account/user-provider";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { request } from "@/lib/fetcher";
import { ACCOUNT_LINKS } from "./links";

const item =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-ink-soft transition-colors hover:bg-white/8 hover:text-ink";

export function AccountMenu() {
  const { user, ready, setUser } = useUser();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!ready) return <div className="size-11" />;
  if (!user) {
    return (
      <ButtonLink href="/login" variant="primary">
        Log in
      </ButtonLink>
    );
  }

  async function logout() {
    setOpen(false);
    await request("/api/auth/logout", { method: "POST" }).catch(() => null);
    setUser(null);
    router.push("/");
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label="Your account"
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 items-center gap-2 rounded-lg px-1"
      >
        <Avatar name={user.displayName} seed={user.id} />
        <PiCaretDownBold aria-hidden className={`text-xs transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          id="account-menu"
          className="absolute right-0 mt-2 w-64 animate-enter rounded-panel border border-line bg-surface p-2 shadow-2xl shadow-black/50"
        >
          <p className="truncate px-3 pt-2 font-semibold">{user.displayName}</p>
          <p className="truncate px-3 pb-3 text-sm text-ink-mute">@{user.userName}</p>
          <nav aria-label="Account" className="border-t border-line pt-2">
            {ACCOUNT_LINKS.filter((link) => !link.adminOnly || user.isAdmin).map(({ href, label, Icon }) => (
              <Link key={href} href={href} className={item} onClick={() => setOpen(false)}>
                <Icon aria-hidden className="text-lg" />
                {label}
              </Link>
            ))}
          </nav>
          <div className="mt-2 border-t border-line pt-2">
            <button type="button" onClick={logout} className={item}>
              <PiSignOut aria-hidden className="text-lg" />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
