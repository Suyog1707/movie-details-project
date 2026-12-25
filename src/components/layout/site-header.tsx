"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountMenu } from "./account-menu";
import { currentPage, MAIN_LINKS, SEARCH_LINK } from "./links";
import { Logo } from "./logo";

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <>
      <header className="sticky top-0 z-40 bg-canvas/85 backdrop-blur-xl">
        <div className="page-x flex h-17 items-center justify-between gap-6">
          <Logo />
          <nav aria-label="Main" className="hidden flex-1 gap-1 md:flex">
            {MAIN_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={currentPage(pathname, href)}
                className="flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-ink-soft transition-colors hover:text-ink aria-[current=page]:bg-white/12 aria-[current=page]:text-ink"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-4">
            <Link
              href={SEARCH_LINK.href}
              aria-label={SEARCH_LINK.label}
              aria-current={currentPage(pathname, SEARCH_LINK.href)}
              className="hidden size-11 place-items-center rounded-full text-xl text-ink-soft transition-colors hover:bg-white/10 hover:text-ink aria-[current=page]:text-ink md:grid"
            >
              <SEARCH_LINK.Icon aria-hidden />
            </Link>
            <AccountMenu />
          </div>
        </div>
      </header>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <ul className="grid grid-cols-5">
          {[...MAIN_LINKS, SEARCH_LINK].map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentPage(pathname, href)}
                className="grid h-15 content-center justify-items-center gap-1 text-xs font-medium text-ink-mute transition-colors -outline-offset-2 aria-[current=page]:text-ink"
              >
                <Icon aria-hidden className="text-2xl" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
