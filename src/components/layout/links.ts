import type { IconType } from "react-icons";
import {
  PiBookmarkSimple, PiClockCounterClockwise, PiFilmSlate, PiFilmStrip, PiHeart, PiHouse, PiMagnifyingGlass, PiSparkle,
  PiTelevisionSimple, PiUserCircle, PiUsersThree,
} from "react-icons/pi";

type NavLink = { href: string; label: string; Icon: IconType };

export const MAIN_LINKS: NavLink[] = [
  { href: "/", label: "Home", Icon: PiHouse },
  { href: "/browse/movie", label: "Movies", Icon: PiFilmStrip },
  { href: "/browse/tv", label: "Shows", Icon: PiTelevisionSimple },
  { href: "/browse/anime", label: "Anime", Icon: PiSparkle },
  { href: "/party", label: "Party", Icon: PiUsersThree },
];

/** An icon in the header on wide screens, and the last tab on phones. */
export const SEARCH_LINK: NavLink = { href: "/search", label: "Search", Icon: PiMagnifyingGlass };

export const ACCOUNT_LINKS: (NavLink & { adminOnly?: boolean })[] = [
  { href: "/watchlist", label: "Watchlist", Icon: PiBookmarkSimple },
  { href: "/favorites", label: "Favorites", Icon: PiHeart },
  { href: "/history", label: "History", Icon: PiClockCounterClockwise },
  { href: "/profile", label: "Profile", Icon: PiUserCircle },
  { href: "/admin", label: "Manage titles", Icon: PiFilmSlate, adminOnly: true },
];

/** For aria-current: marks the link of the page being shown. */
export const currentPage = (pathname: string, href: string) =>
  pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)) ? "page" : undefined;
