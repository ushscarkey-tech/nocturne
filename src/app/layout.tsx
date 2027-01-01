import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Jost } from "next/font/google";
import { LocaleSync } from "@/components/shell/LocaleSync";
import { NativeBridge } from "@/components/shell/NativeBridge";
import { ServiceWorker } from "@/components/shell/ServiceWorker";
import "./globals.css";

// Names and figures, drawn thin.
const jost = Jost({ variable: "--font-jost", subsets: ["latin", "latin-ext"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });
const fontVars = [jost, plexMono].map((f) => f.variable).join(" ");

// Korean body text uses Pretendard, served with
// the site in small subsets. The other CJK faces come from Google Fonts for
// the chosen language only, without holding up the first paint (LocaleSync).
const PRETENDARD = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/fonts/pretendard/pretendardvariable-dynamic-subset.css`;

export const metadata: Metadata = {
  // Absolute URLs for share cards: the Pages site, under the base path (/nocturne). NEXT_PUBLIC_SITE_URL overrides the host.
  metadataBase: new URL(`${process.env.NEXT_PUBLIC_SITE_URL ?? "https://ushscarkey-tech.github.io"}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`),
  title: { default: "Nocturne", template: "%s · Nocturne" },
  description: "시험 범위와 날짜를 넣으면 밤마다 할 공부가 정해지는 야간열차 플래너.",
  applicationName: "Nocturne",
  keywords: ["Nocturne", "공부 플래너", "스터디 플래너", "시험 공부", "집중 타이머", "study planner", "focus timer", "night train"],
  authors: [{ name: "울곽병아리" }],
  creator: "울곽병아리",
  // Share cards: a still from the ride, with the headline (public/landing/og.jpg, 1200×630).
  openGraph: {
    type: "website",
    siteName: "Nocturne",
    title: "Nocturne, 오늘 밤 어디까지",
    description: "시험 범위와 날짜를 넣으면 밤마다 할 공부가 정해지는 야간열차 플래너.",
    locale: "ko_KR",
    alternateLocale: ["en_US", "ja_JP", "zh_CN"],
    images: [{ url: "/landing/og.jpg", width: 1200, height: 630, alt: "Nocturne, 오늘 밤 어디까지" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nocturne, 오늘 밤 어디까지",
    description: "시험 범위와 날짜를 넣으면 밤마다 할 공부가 정해지는 야간열차 플래너.",
    images: ["/landing/og.jpg"],
  },
  // On iPhone and iPad, "Add to Home Screen" opens it full screen.
  appleWebApp: { capable: true, title: "Nocturne", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0a0b0c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVars} antialiased`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={PRETENDARD} />
      </head>
      <body>
        <LocaleSync />
        <ServiceWorker />
        <NativeBridge />
        {children}
      </body>
    </html>
  );
}
