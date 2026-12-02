import type { Locale } from "@/core/types";

/**
 * The page is exported as static HTML in English. To keep a Korean (or
 * Japanese, Chinese) reader from seeing English flash by, and the headline
 * re-flow, a tiny inline script runs while the HTML is parsed, before the
 * first paint (see node_modules/next/dist/docs/01-app/02-guides/
 * preventing-flash-before-hydration.md). It:
 *
 *   - picks the language the way `detectLocale()` does (saved choice, then the browser's),
 *   - sets `data-lpl` and `lang` on <html> (the type scale in landing.module.css keys off it),
 *   - rewrites the text of the above-the-fold elements marked `data-lp="key"`
 *     (each carries suppressHydrationWarning, so React keeps what's in the DOM),
 *   - starts that language's display fonts loading (same link LocaleSync adds, same id),
 *   - and, for a returning traveller, sets `data-lp-away` so the page isn't painted
 *     while page.tsx sends them on to /tonight.
 */

export type PrepaintDict = Record<string, Record<Locale, string>>;

/** Each language's faces on Google Fonts, exactly as LocaleSync requests them. */
const CJK_FONTS: Partial<Record<Locale, string>> = {
  ko: "family=IBM+Plex+Sans+KR:wght@400;500&family=Noto+Serif+KR:wght@300;400",
  ja: "family=IBM+Plex+Sans+JP:wght@400;500&family=Shippori+Mincho:wght@400;500",
  zh: "family=Noto+Sans+SC:wght@400;500&family=Noto+Serif+SC:wght@400;500",
};

export function prepaintScript(dict: PrepaintDict): string {
  const byLocale: Partial<Record<Locale, Record<string, string>>> = {};
  for (const l of ["ko", "ja", "zh", "en"] as Locale[]) {
    byLocale[l] = Object.fromEntries(Object.entries(dict).map(([k, v]) => [k, v[l]]));
  }
  const data = JSON.stringify({ t: byLocale, f: CJK_FONTS }).replace(/</g, "\\u003c");
  return `(function(){try{var D=${data},h=document.documentElement,l=null,ls=null;
try{ls=window.localStorage;l=ls.getItem("nocturne:locale")}catch(e){}
if(!D.t[l]){var n=(navigator.language||"en").slice(0,2);l=(n==="ko"||n==="ja"||n==="zh")?n:"en"}
h.setAttribute("data-lpl",l);h.lang=l;
var r=false;try{if(ls){if(ls.getItem("nocturne:mode")==="cloud")r=true;else{var raw=ls.getItem("nocturne:v1:demo");if(raw){var p=JSON.parse(raw);r=!!(p&&p.profile&&p.profile.onboardedAt)}}}}catch(e){}
if(r&&!new URLSearchParams(location.search).has("about"))h.setAttribute("data-lp-away","");
var f=D.f[l];if(f&&!document.getElementById("nocturne-fonts-"+l)){var k=document.createElement("link");k.id="nocturne-fonts-"+l;k.rel="stylesheet";k.href="https://fonts.googleapis.com/css2?"+f+"&display=swap";document.head.appendChild(k)}
if(l!=="en"){var t=D.t[l],e=document.querySelectorAll("[data-lp]");for(var i=0;i<e.length;i++){var v=t[e[i].getAttribute("data-lp")];if(v!=null)e[i].textContent=v}}
var s=document.getElementById("lp-lang");if(s)s.value=l;
}catch(e){}})();`;
}

/**
 * A script that runs on a full page load and is inert when React renders it
 * on the client (a soft navigation renders the right language directly).
 */
export function InlineScript({ html }: { html: string }) {
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}
