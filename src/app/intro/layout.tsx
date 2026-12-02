import type { Metadata } from "next";

// The root template adds " · Nocturne"; the intro is the product itself, so it stands alone.
export const metadata: Metadata = { title: { absolute: "Nocturne" } };

export default function IntroLayout({ children }: LayoutProps<"/intro">) {
  return children;
}
