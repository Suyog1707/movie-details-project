import Link from "next/link";

/** Two overlapping frames: the same picture, shared. */
export function Logo() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-lg" aria-label="CineVerse home">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect x="2" y="5" width="20" height="16" rx="4" className="fill-brand" />
        <rect x="10" y="11" width="20" height="16" rx="4" className="fill-ink" />
        <path d="M17.5 15.2v7.6l6.3-3.8z" className="fill-canvas" />
      </svg>
      <span className="hidden font-display text-xl font-bold tracking-tight sm:block">CineVerse</span>
    </Link>
  );
}
