"use client";

import type { CSSProperties } from "react";
import type { Locale } from "@/core/types";
import { CLIP_LABELS, Clip, PrimaryCta, SecondaryCta, styles as s, useCopy } from "./kit";
import { NAV, NAV_PREPAINT } from "./Nav";
import { InlineScript, prepaintScript, type PrepaintDict } from "./prepaint";

interface Copy {
  eyebrow: string;
  title1: string;
  title2: string;
  sub: string;
  cta: string;
  open: string;
  openHint: string;
  meta: string;
  line: string;
  live: string;
  caption: string;
  clip: string;
}

const HERO: Record<Locale, Copy> = {
  ko: {
    eyebrow: "학생을 위한 야간열차 공부 플래너",
    title1: "계획이 틀어져도,",
    title2: "노선은 다시 이어집니다",
    sub: "Nocturne은 오늘 밤 내 상태에 맞춰 공부 계획을 다시 짜 주는 플래너예요. 할 일을 관리하는 대신, 끝까지 가는 과정을 함께합니다.",
    cta: "무료로 시작하기",
    open: "바로 열기",
    openHint: "소개를 건너뛰고 바로 설정으로 가요",
    meta: "설치 없이 브라우저에서 · 오프라인 지원 · 데이터는 내 기기에",
    line: "어스름 → 한밤",
    live: "운행 중",
    caption: "실제 앱 화면 — 집중 타이머가 객차의 창이 되고, 창밖으로 밤 기차가 달립니다.",
    clip: "비 내리는 객차 창밖으로 밤 풍경이 지나가고, 가운데에 집중 타이머가 흐르는 Nocturne 화면",
  },
  en: {
    eyebrow: "A night-train study planner",
    title1: "When the plan slips,",
    title2: "the line carries on.",
    sub: "Nocturne re-plans tonight's studying around how you're actually doing. It doesn't just manage your tasks; it gets you to the last stop.",
    cta: "Start free",
    open: "Open the app",
    openHint: "Skip the intro and go straight to setup",
    meta: "Runs in your browser · works offline · your data stays on your device",
    line: "Dusk → Midnight",
    live: "In service",
    caption: "The real app — the focus timer becomes a carriage window, with the night going by outside.",
    clip: "Nocturne's focus timer over a rain-streaked carriage window, with night scenery passing outside",
  },
  ja: {
    eyebrow: "学生のための夜行列車プランナー",
    title1: "計画がずれても、",
    title2: "路線はまたつながる。",
    sub: "Nocturneは、今夜の自分の状態に合わせて勉強の計画を組み直すプランナー。タスクを管理するのではなく、最後までたどり着く過程に寄り添います。",
    cta: "無料ではじめる",
    open: "すぐに開く",
    openHint: "紹介を飛ばして設定へ",
    meta: "インストール不要 · オフライン対応 · データは端末の中に",
    line: "黄昏 → 真夜中",
    live: "運行中",
    caption: "実際のアプリ画面 — 集中タイマーが客車の窓になり、窓の外を夜汽車が走ります。",
    clip: "雨の客車の窓の外を夜景が流れ、中央に集中タイマーが進むNocturneの画面",
  },
  zh: {
    eyebrow: "为学生打造的夜行列车学习规划",
    title1: "计划被打乱，",
    title2: "线路依然向前。",
    sub: "Nocturne 会根据你今晚的真实状态，重新安排学习计划。它不只是管理待办，而是陪你走到终点站。",
    cta: "免费开始",
    open: "直接打开",
    openHint: "跳过介绍，直接设置",
    meta: "无需安装 · 支持离线 · 数据保存在你的设备上",
    line: "黄昏 → 深夜",
    live: "运行中",
    caption: "真实应用画面 —— 专注计时器化作车厢的窗，窗外是夜行列车掠过的风景。",
    clip: "雨中的车厢窗外夜景掠过，中间是 Nocturne 的专注计时器",
  },
};

/** Everything above the fold that the pre-paint script puts in the reader's language before the first paint. */
function buildPrepaint(): PrepaintDict {
  const locales = Object.keys(HERO) as Locale[];
  const pick = (get: (l: Locale) => string) => Object.fromEntries(locales.map((l) => [l, get(l)])) as Record<Locale, string>;
  const dict: PrepaintDict = {};
  for (const k of ["eyebrow", "title1", "title2", "sub", "cta", "open", "meta", "line", "live"] as const) dict[`hero.${k}`] = pick((l) => HERO[l][k]);
  for (const [key, field] of Object.entries(NAV_PREPAINT)) dict[key] = pick((l) => NAV[l][field]);
  return dict;
}
const PREPAINT = prepaintScript(buildPrepaint());

// Far-off lights sliding past the dark, as from a carriage window. Fixed positions: same on server and client.
const LIGHTS = [
  { y: "18%", t: 64, dl: -10, o: 0.35 },
  { y: "26%", t: 92, dl: -51, o: 0.22, c: "#cdc3ae" },
  { y: "34%", t: 48, dl: -31, o: 0.4 },
  { y: "41%", t: 110, dl: -80, o: 0.18, c: "#cdc3ae" },
  { y: "47%", t: 72, dl: -5, o: 0.28 },
  { y: "53%", t: 56, dl: -40, o: 0.32 },
  { y: "58%", t: 120, dl: -20, o: 0.2, c: "#8f978f" },
  { y: "62%", t: 84, dl: -66, o: 0.3 },
];

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function Hero() {
  const c = useCopy(HERO);
  const clip = useCopy(CLIP_LABELS);
  return (
    <section aria-labelledby="lp-title" className="relative pb-24 pt-[124px] sm:pt-[148px] lg:pb-32 lg:pt-[176px]">
      <div className={s.heroGlow} aria-hidden />
      <div className={s.drift} style={{ height: 760 }} aria-hidden>
        {LIGHTS.map((l, i) => (
          <i key={i} style={{ "--y": l.y, "--t": `${l.t}s`, "--dl": `${l.dl}s`, "--o": l.o, "--c": l.c } as CSSProperties} />
        ))}
      </div>

      <div className={`${s.wrap} flex flex-col items-center text-center`}>
        <p className={`${s.enter} ${s.eyebrow} font-mono text-[0.6875rem] uppercase text-mist`} style={d(0)}>
          <span data-lp="hero.eyebrow" suppressHydrationWarning>
            {c.eyebrow}
          </span>
        </p>
        <h1 id="lp-title" className={`${s.display} ${s.h1} mt-6 text-paper`}>
          <span className={`${s.enter} block`} style={d(70)} data-lp="hero.title1" suppressHydrationWarning>
            {c.title1}
          </span>
          <span className={`${s.enter} block`} style={d(150)} data-lp="hero.title2" suppressHydrationWarning>
            {c.title2}
          </span>
        </h1>
        <p className={`${s.enter} ${s.lead} mt-6 text-paper-dim`} style={d(260)}>
          <span data-lp="hero.sub" suppressHydrationWarning>
            {c.sub}
          </span>
        </p>
        <div className={`${s.enter} mt-9 flex w-full flex-col items-stretch justify-center gap-3 min-[420px]:w-auto min-[420px]:flex-row`} style={d(360)}>
          <PrimaryCta href="/intro" lp="hero.cta">
            {c.cta}
          </PrimaryCta>
          <SecondaryCta href="/welcome" lp="hero.open" title={c.openHint}>
            {c.open}
          </SecondaryCta>
        </div>
        <p className={`${s.enter} mt-5 font-mono text-[0.6875rem] tracking-[0.04em] text-haze`} style={d(440)}>
          <span data-lp="hero.meta" suppressHydrationWarning>
            {c.meta}
          </span>
        </p>
      </div>

      {/* The product, playing. Drop public/landing/hero.mp4 + hero.webm + hero-poster.jpg to replace the clip. */}
      <div className={`${s.wrap} mt-14 lg:mt-20`}>
        <figure className={`${s.enter} mx-auto max-w-[1120px]`} style={d(560)}>
          <div className={s.screen}>
            <div className={`${s.screenBar} flex h-9 items-center justify-between gap-3 px-3.5 font-mono text-[0.625rem] tracking-[0.14em] text-mist sm:text-[0.6875rem]`}>
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={s.live} aria-hidden />
                <span className="text-paper-dim">NL-1202-05</span>
                <span className="hidden truncate min-[480px]:inline" data-lp="hero.line" suppressHydrationWarning>
                  {c.line}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span data-lp="hero.live" suppressHydrationWarning>
                  {c.live}
                </span>
                <span className="hidden text-haze sm:inline">CAR 08 · 18A</span>
              </span>
            </div>
            <Clip name="hero" ratio={16 / 9} eager label={c.clip} playLabel={clip.play} pauseLabel={clip.pause} />
          </div>
          <figcaption className="mt-4 text-center font-mono text-[0.6875rem] leading-relaxed tracking-[0.04em] text-haze">{c.caption}</figcaption>
        </figure>
      </div>

      <InlineScript html={PREPAINT} />
    </section>
  );
}
