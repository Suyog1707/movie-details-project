import type { Metadata, Viewport } from "next";
import { Inter, Outfit } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { UserProvider } from "@/features/account/user-provider";
import { WatchlistProvider } from "@/features/watchlist/watchlist-provider";
import { SITE_NAME, SITE_URL } from "@/shared/config";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: "Discover movies and shows, and watch them together in sync.",
};

export const viewport: Viewport = { themeColor: "#101012", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="absolute top-3 left-3 z-50 -translate-y-24 rounded-full bg-ink px-4 py-2 font-semibold text-canvas focus:translate-y-0"
        >
          Skip to content
        </a>
        <UserProvider>
          <WatchlistProvider>
            <SiteHeader />
            <main id="main" className="flex-1">
              {children}
            </main>
            <SiteFooter />
          </WatchlistProvider>
        </UserProvider>
      </body>
    </html>
  );
}
