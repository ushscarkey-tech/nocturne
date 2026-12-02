"use client";

import Link from "next/link";
import type { Locale } from "@/core/types";
import { Mark, PrimaryCta, Reveal, SecondaryCta, styles as s, useCopy } from "./kit";
import { LanguageSelect } from "./Nav";

interface Copy {
  eyebrow: string;
  title: string;
  lead: string;
  cta: string;
  open: string;
  tagline: string;
  intro: string;
  app: string;
  top: string;
  team: string;
  language: string;
  footer: string;
  skip: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    eyebrow: "오늘 밤 운행",
    title: "오늘 밤, 첫 열차를 타 보세요.",
    lead: "가입 없이 브라우저에서 바로 시작해요. 짧은 소개 여섯 장을 보고 운행 시간만 정하면 출발합니다.",
    cta: "무료로 시작하기",
    open: "바로 열기",
    tagline: "지친 밤에도 다시 출발하는 곳.",
    intro: "소개 보기",
    app: "앱 열기",
    top: "맨 위로",
    team: "팀 울곽병아리가 만들었습니다.",
    language: "언어",
    footer: "사이트 정보",
    skip: "본문으로 건너뛰기",
  },
  en: {
    eyebrow: "Tonight's service",
    title: "Catch the first train tonight.",
    lead: "Start right in your browser, no sign-up. Six short intro slides, set your study hours, and you're off.",
    cta: "Start free",
    open: "Open the app",
    tagline: "Where tired nights set off again.",
    intro: "Watch the intro",
    app: "Open the app",
    top: "Back to top",
    team: "Made by team 울곽병아리.",
    language: "Language",
    footer: "Site",
    skip: "Skip to content",
  },
  ja: {
    eyebrow: "今夜の運行",
    title: "今夜、最初の列車に乗ってみよう。",
    lead: "登録不要、ブラウザですぐ始められます。短い紹介を6枚見て、運行時間を決めれば出発です。",
    cta: "無料ではじめる",
    open: "すぐに開く",
    tagline: "疲れた夜にも、また出発できる場所。",
    intro: "紹介を見る",
    app: "アプリを開く",
    top: "ページの先頭へ",
    team: "チーム울곽병아리がつくりました。",
    language: "言語",
    footer: "サイト情報",
    skip: "本文へスキップ",
  },
  zh: {
    eyebrow: "今晚的班次",
    title: "今晚，搭上第一班列车。",
    lead: "无需注册，在浏览器里直接开始。看完六页简短介绍，设好学习时段，就能出发。",
    cta: "免费开始",
    open: "直接打开",
    tagline: "疲惫的夜晚，也能重新出发。",
    intro: "观看介绍",
    app: "打开应用",
    top: "回到顶部",
    team: "由 울곽병아리 团队打造。",
    language: "语言",
    footer: "网站信息",
    skip: "跳到正文",
  },
};

export function Closing() {
  const c = useCopy(COPY);
  return (
    <section aria-labelledby="lp-closing" className={`${s.section} relative overflow-hidden border-t ${s.rule}`}>
      <div aria-hidden className={s.lampGlow} />
      {/* The rail, running off both edges. */}
      <div aria-hidden className="absolute inset-x-0 bottom-[72px] h-px bg-[linear-gradient(90deg,transparent,rgba(220,174,106,0.35),transparent)]" />
      <div className={`${s.wrap} relative text-center`}>
        <Reveal>
          <p className={`${s.eyebrow} font-mono text-[0.6875rem] uppercase text-mist`}>{c.eyebrow}</p>
        </Reveal>
        <Reveal delay={70}>
          <h2 id="lp-closing" className={`${s.display} ${s.h2} mx-auto mt-5 max-w-[18em] text-paper`}>
            {c.title}
          </h2>
        </Reveal>
        <Reveal delay={140}>
          <p className={`${s.lead} mx-auto mt-5 text-paper-dim`}>{c.lead}</p>
        </Reveal>
        <Reveal delay={210} className="mt-9 flex flex-col items-stretch justify-center gap-3 min-[420px]:flex-row min-[420px]:items-center">
          <PrimaryCta href="/intro">{c.cta}</PrimaryCta>
          <SecondaryCta href="/welcome">{c.open}</SecondaryCta>
        </Reveal>
      </div>
    </section>
  );
}

/** The page's foot: the mark, a few links, the language, and who made it. */
export function Footer() {
  const c = useCopy(COPY);
  return (
    <footer className={`border-t ${s.rule}`} aria-label={c.footer}>
      <div className={`${s.wrap} flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between`}>
        <div>
          <p className="flex items-center gap-2.5">
            <Mark size={20} />
            <span className="font-mono text-[0.75rem] tracking-[0.36em] text-paper">NOCTURNE</span>
          </p>
          <p className="mt-3 text-[0.875rem] text-mist">{c.tagline}</p>
        </div>
        <nav aria-label={c.footer}>
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[0.875rem]">
            <li>
              <Link href="/intro" className={s.navLink}>
                {c.intro}
              </Link>
            </li>
            <li>
              <Link href="/welcome" className={s.navLink}>
                {c.app}
              </Link>
            </li>
            <li>
              <a href="#lp-title" className={s.navLink}>
                {c.top}
              </a>
            </li>
            <li className="-ml-2.5">
              <LanguageSelect label={c.language} />
            </li>
          </ul>
        </nav>
      </div>
      <div className={`${s.wrap} flex flex-col gap-1 border-t py-6 font-mono text-[0.6875rem] tracking-[0.04em] text-haze sm:flex-row sm:justify-between ${s.rule}`}>
        <p>{c.team}</p>
        <p>© 2026 울곽병아리</p>
      </div>
    </footer>
  );
}

/** For keyboard users: straight past the nav. */
export function SkipLink() {
  const c = useCopy(COPY);
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-[3px] focus:bg-paper focus:px-3 focus:py-2 focus:text-night-900"
    >
      {c.skip}
    </a>
  );
}
