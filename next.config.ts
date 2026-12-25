import type { NextConfig } from "next";

const playerOrigin = process.env.NEXT_PUBLIC_PLAYER_ORIGIN ?? "";

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      `frame-src ${playerOrigin} https://www.youtube-nocookie.com`,
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  poweredByHeader: false,
  // TMDB already serves resized images from its CDN, so Next does not re-process them.
  images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts" },
  serverExternalPackages: ["mongoose"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
