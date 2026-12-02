"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/core/types";
import { Eyebrow, Reveal, SectionHead, styles as s, useCopy, useInView, useReducedMotion } from "./kit";

interface Copy {
  eyebrow: string;
  title: string;
  lead: string;
  felt: string;
  wanted: string;
  stats: [string, string, string, string];
  source: string;
}

/** Survey run by the team, 29 students. Percentages are per question (not every student answered every one). */
const FIGURES = [82.8, 93.3, 90, 71.4] as const;

const COPY: Record<Locale, Copy> = {
  ko: {
    eyebrow: "문제 · 학생 29명 설문",
    title: "어려운 건 할 일의 양이 아니에요.",
    lead: "무엇을, 얼마나 할지 매일 밤 혼자 정해야 한다는 것. 그리고 한 번 틀어진 계획을 다시 세울 힘이 남아 있지 않다는 것. 기존 앱은 ‘무엇을’ 할지는 관리해 주지만, ‘지금 내 상황에서 어떻게’는 알려 주지 않아요.",
    felt: "겪고 있는 것",
    wanted: "바라는 것",
    stats: ["계획을 세우고 지키는 게 어렵다", "세운 계획이 무너져 본 적이 있다", "AI가 계획을 실시간으로 조정해 주길 원한다", "감성적인 분위기가 공부에 도움이 된다"],
    source: "출처: 울곽병아리 팀 자체 설문, 학생 29명 (2026). 비율은 문항별 응답자 기준입니다.",
  },
  en: {
    eyebrow: "The problem · survey of 29 students",
    title: "The hard part isn't how much there is to do.",
    lead: "It's deciding, alone, every night, what to do and how much. And once the plan breaks, having nothing left to rebuild it with. Most apps manage the what. None of them tell you how, given where you are right now.",
    felt: "What they live with",
    wanted: "What they want",
    stats: ["find it hard to make a plan and keep it", "have had a plan fall apart", "want an AI to adjust the plan in real time", "say an emotional atmosphere helps them study"],
    source: "Source: survey of 29 students run by team 울곽병아리 (2026). Percentages are of those who answered each question.",
  },
  ja: {
    eyebrow: "課題 · 学生29名アンケート",
    title: "難しいのは、やることの多さではありません。",
    lead: "何を、どれだけやるかを毎晩ひとりで決めなければならないこと。そして一度崩れた計画を立て直す力が残っていないこと。既存のアプリは「何を」は管理しても、「いまの自分の状況でどうするか」は教えてくれません。",
    felt: "抱えていること",
    wanted: "求めていること",
    stats: ["計画を立てて守るのが難しい", "立てた計画が崩れたことがある", "AIに計画をリアルタイムで調整してほしい", "雰囲気のある空間は勉強の助けになる"],
    source: "出典：チーム울곽병아리による学生29名へのアンケート（2026）。割合は設問ごとの回答者数に基づきます。",
  },
  zh: {
    eyebrow: "问题 · 29 名学生问卷",
    title: "难的不是要做的事太多。",
    lead: "而是每天晚上都得自己决定做什么、做多少；计划一旦被打乱，就再也没有力气重新安排。现有的应用管理的是“做什么”，却不会告诉你“以我现在的状态，该怎么做”。",
    felt: "正在经历的",
    wanted: "希望得到的",
    stats: ["觉得制定并坚持计划很难", "经历过计划崩掉", "希望 AI 能实时调整计划", "认为有氛围感的环境有助于学习"],
    source: "来源：울곽병아리 团队对 29 名学生的问卷调查（2026）。比例按各题作答人数计算。",
  },
};

/** Counts up to the figure once it comes into view; with reduced motion it simply shows it. */
function Figure({ value, delay }: { value: number; delay: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!seen || reduce) return;
    let raf = 0;
    const start = performance.now() + delay;
    const dur = 1300;
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / dur));
      setShown(value * (1 - Math.pow(1 - k, 4)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, reduce, value, delay]);
  const decimals = Number.isInteger(value) ? 0 : 1;
  // Before it's seen (and without JS) the real figure is in the HTML.
  const text = (shown === null || reduce ? value : shown).toFixed(decimals);
  return (
    <span ref={ref} className={s.figure}>
      <span aria-hidden>{text}</span>
      <span className="sr-only">{value.toFixed(decimals)}%</span>
      <span className={s.figureUnit} aria-hidden>
        %
      </span>
    </span>
  );
}

export function Problem() {
  const c = useCopy(COPY);
  return (
    <section id="problem" aria-labelledby="lp-problem" className={`${s.section} border-t ${s.rule}`}>
      <div className={s.wrap}>
        <SectionHead id="lp-problem" eyebrow={c.eyebrow} tone="signal" title={c.title} lead={c.lead} />

        <div className="mt-16 grid grid-cols-1 gap-y-12 lg:mt-24 lg:grid-cols-2 lg:gap-x-0">
          {[0, 1].map((group) => (
            <div key={group} className={`${group === 1 ? "lg:border-l lg:pl-12" : "lg:pr-12"} ${s.rule}`}>
              <Reveal>
                <Eyebrow tone={group === 0 ? "signal" : "lamp"} className="flex items-center gap-2">
                  <span aria-hidden className="inline-block h-[5px] w-[5px] rounded-[1px]" style={{ background: "currentColor" }} />
                  {group === 0 ? c.felt : c.wanted}
                </Eyebrow>
              </Reveal>
              <ul className={`mt-6 grid grid-cols-1 border-t min-[480px]:grid-cols-2 ${s.rule}`}>
                {[0, 1].map((j) => {
                  const i = group * 2 + j;
                  return (
                    <Reveal
                      as="li"
                      key={i}
                      delay={j * 90}
                      className={`border-b py-7 min-[480px]:py-9 ${s.rule} ${j === 1 ? "min-[480px]:border-l min-[480px]:pl-8" : "min-[480px]:pr-8"}`}
                    >
                      <p className="text-paper">
                        <Figure value={FIGURES[i]} delay={j * 120} />
                      </p>
                      <p className="mt-4 max-w-[16rem] text-[0.9375rem] leading-relaxed text-paper-dim">{c.stats[i]}</p>
                    </Reveal>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <Reveal>
          <p className="mt-8 font-mono text-[0.6875rem] leading-relaxed tracking-[0.03em] text-haze">{c.source}</p>
        </Reveal>
      </div>
    </section>
  );
}
