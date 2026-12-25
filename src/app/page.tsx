import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

const TITLE = "Nocturne, 언제 끝나는지 알려 주는 공부 플래너";
const DESCRIPTION =
  "시험 범위를 붙여 넣으면 남은 날에 나눠 담고 언제 끝나는지 알려 줘요. 밤이 틀어지면 남은 계획을 다시 짜고요. 가입 없이 무료로 써요.";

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
    images: [{ url: "/landing/og.png", width: 1200, height: 630, alt: TITLE }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/landing/og.png"] },
};

/** The public front page (src/components/landing). Add `?about` to see it once you use the app. */
export default function Home() {
  return <Landing />;
}
