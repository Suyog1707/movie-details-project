"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PiMagnifyingGlassBold } from "react-icons/pi";
import { AccountMenu } from "./account-menu";
import { MAIN_LINKS } from "./links";
import { Logo } from "./logo";

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 bg-canvas/85 backdrop-blur-xl">
      <div className="page-x flex h-17 items-center gap-3 sm:gap-6">
        <Logo />
        <nav aria-label="Main" className="scrollbar-none flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {MAIN_LINKS.map(({ href, label }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="flex min-h-11 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap text-ink-soft transition-colors hover:text-ink aria-[current=page]:bg-white/12 aria-[current=page]:text-ink sm:px-4"
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <Link
          href="/search"
          aria-label="Search"
          aria-current={pathname === "/search" ? "page" : undefined}
          className="grid size-11 shrink-0 place-items-center rounded-full text-xl text-ink-soft transition-colors hover:bg-white/10 hover:text-ink aria-[current=page]:text-ink"
        >
          <PiMagnifyingGlassBold aria-hidden />
        </Link>
        <AccountMenu />
      </div>
    </header>
  );
}
