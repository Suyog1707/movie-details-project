import type { IconType } from "react-icons";
import { PiBookmarkSimple, PiFilmSlate, PiUserCircle } from "react-icons/pi";

export const MAIN_LINKS: { href: string; label: string }[] = [
  { href: "/", label: "Home" },
  { href: "/browse/movie", label: "Movies" },
  { href: "/browse/tv", label: "Shows" },
];

export const ACCOUNT_LINKS: { href: string; label: string; Icon: IconType; adminOnly?: boolean }[] = [
  { href: "/watchlist", label: "Watchlist", Icon: PiBookmarkSimple },
  { href: "/profile", label: "Profile", Icon: PiUserCircle },
  { href: "/admin", label: "Manage titles", Icon: PiFilmSlate, adminOnly: true },
];
