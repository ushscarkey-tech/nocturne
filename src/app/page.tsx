import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

const TITLE = "Nocturne — 계획이 틀어져도, 노선은 다시 이어집니다";
const DESCRIPTION =
  "지금 내 상태에 맞춰 오늘 밤 공부 계획을 다시 짜 주는 야간열차 공부 플래너. 무료, 설치 없이 브라우저에서, 오프라인 지원. A night-train study planner that re-plans your night when the plan slips.";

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
    images: [{ url: "/landing/og.png", width: 1200, height: 630, alt: "Nocturne — 계획이 틀어져도, 노선은 다시 이어집니다" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/landing/og.png"] },
};

/**
 * The public front page. Its sections live in src/components/landing; the
 * client side there also sends returning travellers on to /tonight (add
 * `?about` to the address to see the page anyway).
 */
export default function Home() {
  return <Landing />;
}
