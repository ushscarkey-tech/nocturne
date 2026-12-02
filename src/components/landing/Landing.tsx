"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLocale } from "@/i18n";
import { isReturning } from "@/lib/returning";
import { Closing, Footer, SkipLink } from "./Closing";
import { Emotion } from "./Emotion";
import { Facts } from "./Facts";
import { Features } from "./Features";
import { Hero } from "./Hero";
import { styles as s } from "./kit";
import { Nav } from "./Nav";
import { Pricing } from "./Pricing";
import { Problem } from "./Problem";
import { Reroute } from "./Reroute";

/**
 * Nocturne's public front page: the trouble, how the line re-plans, the
 * features in real footage, why it feels like a night train, plain facts,
 * pricing, and the way in (/intro, or straight to /welcome).
 *
 * Returning travellers go straight on to tonight's line; `?about` shows the page anyway.
 */
export function Landing() {
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    if (isReturning() && !new URLSearchParams(window.location.search).has("about")) router.replace("/tonight");
  }, [router]);

  // Keep <html data-lpl> (the type scale's language) in step with the chosen language.
  useEffect(() => {
    document.documentElement.setAttribute("data-lpl", locale);
  }, [locale]);

  // Soft navigations never run the pre-paint script; and leaving the page, tidy up after it.
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-lp-ready", "");
    if (!(isReturning() && !new URLSearchParams(window.location.search).has("about"))) html.removeAttribute("data-lp-away");
    return () => {
      html.removeAttribute("data-lpl");
      html.removeAttribute("data-lp-away");
      html.removeAttribute("data-lp-ready");
    };
  }, []);

  return (
    <div className={s.root}>
      <SkipLink />
      <Nav />
      <main id="main">
        <Hero />
        <Problem />
        <Reroute />
        <Features />
        <Emotion />
        <Facts />
        <Pricing />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
