import { SITE_NAME } from "@/shared/config";

export function SiteFooter() {
  return (
    <footer className="page-x mt-20 border-t border-line pt-10 pb-28 text-sm md:pb-10 text-ink-mute">
      <p className="max-w-prose">
        {SITE_NAME} is a college project made for learning. This product uses the TMDB API but is not
        endorsed or certified by{" "}
        <a href="https://www.themoviedb.org" className="text-ink-soft underline underline-offset-4">
          TMDB
        </a>
        .
      </p>
    </footer>
  );
}
