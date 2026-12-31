import { NativeShell } from "@/components/app/native-shell";
import { SkipLink } from "@/components/app/skip-link";
import type { Metadata, Viewport } from "next";
import { Literata, Noto_Nastaliq_Urdu, Public_Sans } from "next/font/google";
import { siteConfig } from "@/config/site";
import "./globals.css";

const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin"],
  display: "swap",
});

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
  display: "swap",
});

const nastaliq = Noto_Nastaliq_Urdu({
  variable: "--font-nastaliq",
  subsets: ["arabic"],
  weight: ["600"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name}: bills and notices, read for you`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  openGraph: {
    title: siteConfig.name,
    description: siteConfig.description,
    siteName: siteConfig.name,
    locale: "en_PK",
    type: "website",
  },
};

export const viewport: Viewport = {
  // The browser's own bar matches the paper, by day and by night.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eff1ec" },
    { media: "(prefers-color-scheme: dark)", color: "#101218" },
  ],
  // Lets the tab bar reach under a phone's home indicator, padded by its safe area.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${literata.variable} ${publicSans.variable} ${nastaliq.variable}`}
    >
      <body className="min-h-dvh">
        <SkipLink />
        {children}
        <NativeShell />
      </body>
    </html>
  );
}
