import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

const TITLE = "Nocturne, 오늘 밤 어디까지";
const DESCRIPTION = "시험 범위와 날짜를 넣으면 밤마다 할 공부가 정해지는 야간열차 플래너.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Nocturne",
    title: TITLE,
    description: DESCRIPTION,
    locale: "ko_KR",
    alternateLocale: ["en_US", "ja_JP", "zh_CN"],
    images: [{ url: "/landing/og.jpg", width: 1200, height: 630, alt: TITLE }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/landing/og.jpg"] },
};

/** The public front page (src/components/landing). */
export default function Home() {
  return <Landing />;
}
