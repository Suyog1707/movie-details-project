import type { IconType } from "react-icons";
import { PiUserCircle } from "react-icons/pi";

export const MAIN_LINKS: { href: string; label: string }[] = [
  { href: "/", label: "Home" },
  { href: "/browse/movie", label: "Movies" },
  { href: "/browse/tv", label: "Shows" },
];

export const ACCOUNT_LINKS: { href: string; label: string; Icon: IconType; adminOnly?: boolean }[] = [
  { href: "/profile", label: "Profile", Icon: PiUserCircle },
];
