import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Nav } from "@/components/nav";
import { FooterWrapper } from "@/components/footer-wrapper";
import { SiteChrome } from "@/components/site-chrome";
import { SessionProvider } from "@/components/session-provider";
import { Toaster } from "@/components/ui/toaster";
import { BRAND_NAME, BRAND_SITE_URL } from "@/lib/brand";
import { SITE_DESCRIPTION, siteJsonLd } from "@/lib/seo";

// Inter and Roboto are self-hosted as latin-subset *variable* fonts (wght 100-900).
//
// Why not `next/font/google`: that fetches the CSS + font files from Google at build
// time, and Google intermittently responds 200 with extensionless `/l/font?kit=...`
// URLs. Next's loader then runs `/\.(woff|woff2|eot|ttf|otf)$/.exec(url)![1]` on those
// URLs and throws `TypeError: Cannot read properties of null (reading '1')`, failing
// the whole build (vercel/next.js#99114, roughly 1 in 60 responses). Next's internal
// `retry()` only covers transport errors and non-200s, so a 200 with bad URLs passes
// straight through. Self-hosting removes the build-time Google fetch entirely.
//
// One variable file per family replaces the previous nine per-weight files:
// 89 KB total instead of 409 KB. All latin text is unchanged — these ARE Google's
// `latin` subsets, the same ones `next/font/google` was already serving.
//
// Coverage note (measured, not assumed). Google's build-time delivery also pulled in
// non-latin subsets, so nine symbol codepoints that previously rendered in Roboto now
// fall back to system-ui: U+2190/U+2192 (arrows), U+25B4/U+25B8/U+25BE (triangles),
// U+2713/U+2715 (check/cross), U+2248, U+2208 — about 315 occurrences, concentrated in
// the Pro/Elite Pack content pages. They still render, just in the system font. Box
// drawing (U+2500-257F, ~2,600 occurrences) and emoji were ALREADY falling back before
// this change, so those are unaffected. Measured by scanning every rendered content
// tree for non-ASCII codepoints and diffing coverage against the old production CSS.
//
// `weight: "100 900"` is REQUIRED, not decorative: next/font/local only emits a
// `font-weight` descriptor when `weight` is set, so omitting it would pin every
// weight to `normal` (400) and silently flatten all bold text.
const inter = localFont({
  src: "./fonts/inter-variable.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
  fallback: ["system-ui", "sans-serif"],
});

const roboto = localFont({
  src: "./fonts/roboto-variable.woff2",
  variable: "--font-roboto",
  display: "swap",
  weight: "100 900",
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? BRAND_SITE_URL
  ),
  title: {
    default: "CommodityPlay - Connecting the Trading World Through Knowledge",
    template: `%s | ${BRAND_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "commodity trading",
    "career guide",
    "playbook",
    "energy trading",
    "metals trading",
    "agriculture trading",
    "desk analyst",
  ],
  openGraph: {
    type: "website",
    locale: "en_SG",
    url: BRAND_SITE_URL,
    siteName: BRAND_NAME,
    title: "CommodityPlay - Connecting the Trading World Through Knowledge",
    description:
      "The definitive career guide for commodity trading. From first desk to senior coverage.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: BRAND_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND_NAME,
    description: "The definitive career guide for commodity trading.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/brand/logo-mark.png",
    apple: "/brand/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0830a0",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${roboto.variable}`}>
      <body className="font-sans antialiased bg-white text-gray-800 min-h-screen flex flex-col overflow-x-hidden">
        {/*
          Structured data — `Organization` + `WebSite`, emitted once per document
          from the root layout.

          This is what lets Google treat "CommodityPlay" as a brand ENTITY rather
          than a string that happens to appear on a page; it is a prerequisite for
          a brand-name query resolving at all. The entities are built in
          `src/lib/seo.ts` so the canonical origin and identity have one source.

          Rendered as a plain <script type="application/ld+json"> because that is
          exactly what the crawler reads — Next's metadata API has no JSON-LD slot.
          `JSON.stringify` on our own constant objects, never user input.
        */}
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd()) }}
        />
        {/*
          No-JS fallback. The scroll-reveal wrappers (`Reveal`, `StaggerItem` in
          components/animations.tsx) render framer-motion's `initial="hidden"` as an
          inline `opacity:0;transform:translateY(…)`, and only become visible once
          JS hydrates and the IntersectionObserver fires. With scripting unavailable
          they would stay invisible forever — which on `/pricing` hides the entire
          Pro/Elite grid, leaving only the free plan. Every inline `opacity:0` in the
          SSR output is one of those wrappers, so this is precisely scoped to them.
        */}
        <noscript>
          <style>{`[style*="opacity:0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <SessionProvider>
          <SiteChrome nav={<Nav />} footer={<FooterWrapper />}>
            {children}
          </SiteChrome>
          <Toaster />
        </SessionProvider>
      </body>
    </html>
  );
}
