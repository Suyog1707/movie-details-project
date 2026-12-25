"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { loginHref } from "@/lib/safe-next";
import type { PublicUser } from "@/shared/types";
import { useUser } from "./user-provider";

/** Shows its content only to logged-in users. The API checks access again on the server. */
export function RequireLogin({
  reason,
  children,
}: {
  reason: string;
  children: (user: PublicUser) => ReactNode;
}) {
  const { user, ready } = useUser();
  const pathname = usePathname();
  if (!ready) return <div aria-busy="true" className="min-h-[50vh]" />;
  if (!user) {
    return (
      <div className="page-x grid min-h-[50vh] content-center justify-items-start gap-4">
        <h1 className="text-3xl font-bold">Log in first</h1>
        <p className="max-w-md text-ink-soft">{reason}</p>
        <ButtonLink href={loginHref(pathname)} variant="brand">
          Log in
        </ButtonLink>
      </div>
    );
  }
  return children(user);
}
