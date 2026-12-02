"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/core/types";
import { LOCALES, rememberLocale, useLocale } from "@/i18n";
import { Mark, styles as s, useCopy } from "./kit";

export const NAV: Record<Locale, { problem: string; how: string; features: string; why: string; pricing: string; cta: string; home: string; language: string; menu: string }> = {
  ko: { problem: "문제", how: "작동 방식", features: "기능", why: "감성", pricing: "요금제", cta: "시작하기", home: "Nocturne 홈", language: "언어", menu: "주요 메뉴" },
  en: {
    problem: "Problem",
    how: "How it works",
    features: "Features",
    why: "Why a train",
    pricing: "Pricing",
    cta: "Get started",
    home: "Nocturne home",
    language: "Language",
    menu: "Main",
  },
  ja: { problem: "課題", how: "しくみ", features: "機能", why: "雰囲気", pricing: "料金", cta: "はじめる", home: "Nocturne ホーム", language: "言語", menu: "メインメニュー" },
  zh: { problem: "问题", how: "原理", features: "功能", why: "氛围", pricing: "价格", cta: "开始使用", home: "Nocturne 首页", language: "语言", menu: "主菜单" },
};

/** Text in the nav that the pre-paint script swaps into the reader's language. */
export const NAV_PREPAINT = {
  "nav.problem": "problem",
  "nav.how": "how",
  "nav.features": "features",
  "nav.why": "why",
  "nav.pricing": "pricing",
  "nav.cta": "cta",
} as const;

/** The language picker: a plain select, styled down to a mono label. */
export function LanguageSelect({ id, label, className = "" }: { id?: string; label: string; className?: string }) {
  const locale = useLocale();
  return (
    <label className={`relative items-center ${className || "inline-flex"}`}>
      <span className="sr-only">{label}</span>
      <select
        id={id}
        value={locale}
        onChange={(e) => rememberLocale(e.target.value as Locale)}
        className="h-9 cursor-pointer appearance-none rounded-[3px] border border-transparent bg-transparent pl-2.5 pr-6 font-mono text-[0.75rem] tracking-[0.04em] text-mist transition-colors duration-150 hover:text-paper focus-visible:border-[rgba(239,230,211,0.2)]"
        suppressHydrationWarning
      >
        {LOCALES.map((l) => (
          <option key={l.id} value={l.id} lang={l.id} className="bg-night-900 text-paper">
            {l.name}
          </option>
        ))}
      </select>
      <svg aria-hidden width="8" height="8" viewBox="0 0 8 8" className="pointer-events-none absolute right-2 text-haze">
        <path d="M1 2.5 4 5.5 7 2.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    </label>
  );
}

/** Fixed bar: the mark at left, a few anchors, language and the way in at right. Blurs the page under it once scrolled. */
export function Nav() {
  const c = useCopy(NAV);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const links = [
    { href: "#problem", key: "nav.problem", text: c.problem },
    { href: "#how", key: "nav.how", text: c.how },
    { href: "#features", key: "nav.features", text: c.features },
    { href: "#why", key: "nav.why", text: c.why },
    { href: "#pricing", key: "nav.pricing", text: c.pricing },
  ];

  return (
    <header className={`${s.nav} ${scrolled ? s.navScrolled : ""}`}>
      <div className={`${s.wrap} flex h-full items-center justify-between gap-4`}>
        <Link href="/?about" className="-ml-1 flex items-center gap-2.5 rounded-[3px] px-1 py-1" aria-label={c.home}>
          <Mark size={20} />
          <span className="font-mono text-[0.75rem] tracking-[0.36em] text-paper">NOCTURNE</span>
        </Link>
        <nav aria-label={c.menu} className="hidden lg:block">
          <ul className="flex items-center gap-7">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className={s.navLink}>
                  <span data-lp={l.key} suppressHydrationWarning>
                    {l.text}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSelect id="lp-lang" label={c.language} className="hidden sm:inline-flex" />
          <Link href="/intro" className={`${s.ctaPrimary} ${s.ctaPaper} ${s.navCta}`}>
            <span data-lp="nav.cta" suppressHydrationWarning>
              {c.cta}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
