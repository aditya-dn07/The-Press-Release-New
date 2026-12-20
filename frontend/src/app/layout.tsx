import type { Metadata } from "next";
import { Public_Sans, Source_Serif_4 } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SessionProvider } from "@/components/SessionProvider";
import { ShortlistProvider } from "@/components/ShortlistProvider";
import { VerifyBanner } from "@/components/VerifyBanner";
import { siteConfig, siteUrl } from "@/lib/config";
import "./globals.css";

// Self-hosted at build time by next/font; exposed as CSS variables used in globals.css.
const publicSans = Public_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-public-sans",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin", "latin-ext"],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${siteConfig.name}: ${siteConfig.tagline}`,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    locale: siteConfig.locale.replace("-", "_"),
    images: [{ url: "/assets/logo-tpr.png", width: 2172, height: 724, alt: siteConfig.name }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${publicSans.variable} ${sourceSerif.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-navy font-semibold text-white focus:not-sr-only focus:absolute focus:px-4 focus:py-3 focus:top-3 focus:left-3 hover:text-white"
        >
          Skip to main content
        </a>
        <SessionProvider>
          <Header />
          <VerifyBanner />
          <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
            <ShortlistProvider>{children}</ShortlistProvider>
          </main>
          <Footer />
        </SessionProvider>
      </body>
    </html>
  );
}
