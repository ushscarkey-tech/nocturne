"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Slide, TOTAL } from "@/components/intro/slides";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { Locale } from "@/core/types";
import { LOCALES, rememberLocale, useI18n } from "@/i18n";
import { markIntroSeen } from "@/lib/intro";
import { updateProfile } from "@/state/actions";
import { useStore } from "@/state/store";

const LABEL = {
  ko: { start: "시작하기", skip: "건너뛰기", prev: "이전", next: "다음", keys: "화살표 키로 넘기고, F 키로 전체 화면을 켜요", language: "언어", slides: "슬라이드", slide: "슬라이드 {n}/{total}로 이동" },
  en: { start: "Get started", skip: "Skip", prev: "Back", next: "Next", keys: "Arrow keys to move, F for full screen", language: "Language", slides: "Slides", slide: "Go to slide {n} of {total}" },
  ja: { start: "はじめる", skip: "スキップ", prev: "前へ", next: "次へ", keys: "矢印キーで移動、Fキーで全画面", language: "言語", slides: "スライド", slide: "スライド {n}/{total} へ移動" },
  zh: { start: "开始", skip: "跳过", prev: "上一页", next: "下一页", keys: "方向键翻页，F 键全屏", language: "语言", slides: "幻灯片", slide: "转到第 {n}/{total} 页" },
} as const;

const slideLabel = (template: string, n: number) => template.replace("{n}", String(n)).replace("{total}", String(TOTAL));

/**
 * The guide: how to use it, four steps, each shown by the app's own parts.
 * Works as a presentation too: arrow keys, space, a
 * clicker (Page Up/Down), swipes, F for full screen, `?s=5` to open on a slide.
 */
export default function IntroPage() {
  const router = useRouter();
  const { locale } = useI18n();
  const l = LABEL[locale] ?? LABEL.en;
  const [index, setIndex] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Open on the slide in the address (?s=N, 1-based), for presenting and for checking one slide.
  useEffect(() => {
    const s = Number(new URLSearchParams(window.location.search).get("s"));
    if (Number.isFinite(s) && s >= 1) {
      const t = setTimeout(() => setIndex(Math.min(TOTAL - 1, Math.floor(s) - 1)), 0);
      return () => clearTimeout(t);
    }
  }, []);

  const go = useCallback((i: number) => {
    const next = Math.max(0, Math.min(TOTAL - 1, i));
    setIndex(next);
    const url = new URL(window.location.href);
    url.searchParams.set("s", String(next + 1));
    window.history.replaceState(null, "", url);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea,select")) return;
      // Space and Enter on a focused button press the button, not the deck.
      if ((e.key === " " || e.key === "Enter") && e.target instanceof HTMLButtonElement) return;
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) {
        e.preventDefault();
        go(index + 1);
      } else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === "Home") go(0);
      else if (e.key === "End") go(TOTAL - 1);
      else if (e.key === "f" || e.key === "F") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => {});
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go]);

  function start() {
    markIntroSeen();
    const d = useStore.getState().data;
    router.push(d?.profile.onboardedAt ? "/tonight" : "/welcome");
  }

  function setLang(id: Locale) {
    rememberLocale(id);
    if (useStore.getState().status === "ready") updateProfile({ locale: id });
  }

  const last = index === TOTAL - 1;
  return (
    <div
      className="relative flex h-dvh flex-col overflow-hidden bg-night-900"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const t = touch.current;
        touch.current = null;
        if (!t) return;
        const dx = e.changedTouches[0].clientX - t.x;
        const dy = e.changedTouches[0].clientY - t.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      {/* Top: the name, the language, a way out from any slide. */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between px-5 pt-[max(0.5rem,env(safe-area-inset-top))] md:px-8 md:pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p className="font-sign text-[0.9375rem] font-light tracking-[0.34em]">NOCTURNE</p>
        <div className="-mr-3 flex items-center gap-1">
          <select
            value={locale}
            onChange={(e) => setLang(e.target.value as Locale)}
            aria-label={l.language}
            className="h-11 bg-transparent px-2 text-right text-[0.9375rem] text-paper-dim hover:text-paper [&>option]:bg-night-800"
          >
            {LOCALES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={start} className="h-11 px-3 text-[0.9375rem] text-paper hover:text-lamp">
            {l.skip}
          </button>
        </div>
      </header>

      {/* The slides, stacked; only the current one is shown and running. */}
      <main className="relative min-h-0 flex-1">
        {Array.from({ length: TOTAL }, (_, i) => {
          const active = i === index;
          return (
            <section
              key={i}
              aria-hidden={!active}
              inert={!active}
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${TOTAL}`}
              className="absolute inset-0 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                opacity: active ? 1 : 0,
                transform: active ? "none" : `translate3d(${i < index ? -28 : 28}px,0,0)`,
                visibility: Math.abs(i - index) > 1 ? "hidden" : "visible",
              }}
            >
              <Slide
                n={i}
                active={active}
                action={
                  i === TOTAL - 1 ? (
                    <Button variant="primary" size="lg" className="w-full md:w-auto md:min-w-48" onClick={start}>
                      {l.start}
                    </Button>
                  ) : undefined
                }
              />
            </section>
          );
        })}
      </main>

      {/* Bottom: where we are on the line, and the way on. */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl shrink-0 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className="-ml-2 grid size-12 shrink-0 place-items-center text-paper-dim transition-colors hover:text-paper disabled:pointer-events-none disabled:opacity-30"
            aria-label={l.prev}
          >
            <Icon name="back" size={24} />
          </button>
          {/* The deck as a line of stations, out of the tab order (the arrows and keys move the deck) but named for screen readers. */}
          <div className="relative h-11 min-w-0 flex-1 md:max-w-sm" role="group" aria-label={l.slides}>
            <span className="absolute inset-x-3 top-1/2 h-px bg-rule" aria-hidden>
              <span className="block h-full bg-lamp transition-[width] duration-700" style={{ width: `${(index / (TOTAL - 1)) * 100}%` }} />
            </span>
            <div className="relative flex h-full justify-between">
              {Array.from({ length: TOTAL }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  tabIndex={-1}
                  onClick={() => go(i)}
                  aria-label={slideLabel(l.slide, i + 1)}
                  aria-current={i === index ? "step" : undefined}
                  className="grid w-6 place-items-center"
                >
                  <span
                    aria-hidden
                    className={`block transition-[width,height,background-color,box-shadow] duration-500 ${i === index ? "h-[3px] w-6 rounded-full bg-[#ffe9c2] shadow-[0_0_14px_2px_rgb(255_206_136/0.6)]" : `size-[9px] rounded-full border bg-night-900 ${i < index ? "border-lamp" : "border-haze"}`}`}
                  />
                </button>
              ))}
            </div>
          </div>
          <p className="hidden flex-1 text-right text-[0.9375rem] text-mist lg:block">{l.keys}</p>
          {/* On the last slide the thing to press is Start. */}
          <Button variant="primary" className={`!h-12 md:ml-auto lg:ml-0 ${last ? "invisible" : ""}`} onClick={() => go(index + 1)}>
            {l.next}
          </Button>
        </div>
      </footer>
    </div>
  );
}
