"use client";

import type { Locale } from "@/core/types";
import { Eyebrow, Reveal, asset, styles as s, useCopy } from "./kit";

interface Copy {
  eyebrow: string;
  quote1: string;
  quote2: string;
  body: string;
  stat: string;
  statSource: string;
  pillars: { title: string; body: string }[];
}

const COPY: Record<Locale, Copy> = {
  ko: {
    eyebrow: "왜 감성인가",
    quote1: "밤은 해치우는 시간이 아니라,",
    quote2: "숨을 고르고 다시 출발하는 시간입니다.",
    body: "효율만 올려 주는 앱은 이미 많아요. 하지만 지치고 집중이 흐려지는 시간에 다시 책상 앞에 앉게 하는 건 결국 ‘열고 싶은 마음’이에요. 빗소리, 객차의 불빛, 손에 쥐는 승차권. Nocturne의 감성은 장식이 아니라 공부를 시작하게 하는 이유입니다.",
    stat: "감성적인 분위기가 공부에 도움이 된다고 답했어요",
    statSource: "학생 29명 설문",
    pillars: [
      { title: "상태를 살핍니다", body: "출발할 때 컨디션을 묻고, 흐려지면 노선을 가볍게." },
      { title: "다시 계획합니다", body: "틀어진 계획을 탓하지 않고, 남은 밤에 맞게." },
      { title: "작은 성취를 남깁니다", body: "정거장 하나, 승차권 한 장씩." },
    ],
  },
  en: {
    eyebrow: "Why it feels like a train",
    quote1: "The night isn't for getting through tasks.",
    quote2: "It's for catching your breath and setting off again.",
    body: "There are plenty of apps that make you more efficient. But what gets you back to the desk when you're tired and your focus is going is wanting to open the thing at all. Rain on the glass, the carriage lights, a ticket in your hand: the atmosphere isn't decoration. It's the reason you start.",
    stat: "say an emotional atmosphere helps them study",
    statSource: "Survey of 29 students",
    pillars: [
      { title: "It checks how you are", body: "Asks your focus at departure, and lightens the line when it fades." },
      { title: "It plans again", body: "No blame for the slipped plan, just a route for the night that's left." },
      { title: "It keeps small wins", body: "One station, one ticket at a time." },
    ],
  },
  ja: {
    eyebrow: "なぜ雰囲気なのか",
    quote1: "夜は、片づけるための時間ではなく、",
    quote2: "息を整えて、また出発するための時間。",
    body: "効率を上げるアプリはもうたくさんあります。でも、疲れて集中がぼやける時間に、もう一度机に向かわせるのは「開きたい」という気持ち。雨音、客車の明かり、手にする乗車券。Nocturneの雰囲気は飾りではなく、勉強を始める理由です。",
    stat: "雰囲気のある空間は勉強の助けになると回答",
    statSource: "学生29名アンケート",
    pillars: [
      { title: "状態を確かめる", body: "出発時に調子をたずね、ぼやけたら路線を軽く。" },
      { title: "計画を組み直す", body: "ずれた計画を責めず、残りの夜に合わせて。" },
      { title: "小さな達成を残す", body: "駅をひとつ、乗車券を一枚ずつ。" },
    ],
  },
  zh: {
    eyebrow: "为什么要有氛围",
    quote1: "夜晚不是用来赶任务的，",
    quote2: "而是用来喘口气，再重新出发。",
    body: "提高效率的应用已经很多了。可是在疲惫、专注涣散的时候，让人重新坐回书桌前的，终究是“想打开它”的那份心情。雨声、车厢的灯光、握在手里的车票——Nocturne 的氛围不是装饰，而是开始学习的理由。",
    stat: "认为有氛围感的环境有助于学习",
    statSource: "29 名学生问卷",
    pillars: [
      { title: "关注你的状态", body: "出发时问问你的状态，专注低迷就把线路调轻。" },
      { title: "重新规划", body: "不责怪被打乱的计划，只按剩下的夜晚重排。" },
      { title: "留下小小的成就", body: "一站一站，一张一张车票。" },
    ],
  },
};

export function Emotion() {
  const c = useCopy(COPY);
  return (
    <section id="why" aria-labelledby="lp-why" className={`${s.section} relative overflow-hidden border-t ${s.rule}`}>
      {/* The carriage window at night, far back and out of focus, with rain running down. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("night.jpg")} alt="" width={960} height={448} loading="lazy" decoding="async" className="h-full w-full object-cover opacity-30" />
        <div className="absolute inset-0 bg-[radial-gradient(80%_70%_at_50%_45%,rgba(5,8,14,0.55),#05080e_80%)]" />
        <div className={s.rain} />
        <div className={s.lampGlow} />
      </div>

      <div className={`${s.wrap} text-center`}>
        <Reveal>
          <Eyebrow tone="lamp">{c.eyebrow}</Eyebrow>
        </Reveal>
        <h2 id="lp-why" className={`${s.display} ${s.h2} mx-auto mt-6 max-w-[22em] text-paper`}>
          <Reveal as="span" delay={60} className="block">
            {c.quote1}
          </Reveal>
          <Reveal as="span" delay={140} className="block text-paper-dim">
            {c.quote2}
          </Reveal>
        </h2>
        <Reveal delay={220}>
          <p className={`${s.lead} mx-auto mt-8 text-paper-dim`}>{c.body}</p>
        </Reveal>

        <Reveal delay={280} className="mt-14 flex flex-col items-center">
          <p className="text-paper">
            <span className={s.figure}>
              71.4<span className={s.figureUnit}>%</span>
            </span>
          </p>
          <p className="mt-3 max-w-[22rem] text-[0.9375rem] leading-relaxed text-paper-dim">{c.stat}</p>
          <p className="mt-2 font-mono text-[0.6875rem] tracking-[0.06em] text-haze">{c.statSource}</p>
        </Reveal>

        <ul className={`mx-auto mt-16 grid max-w-[64rem] border-t text-left sm:grid-cols-3 ${s.rule}`}>
          {c.pillars.map((p, i) => (
            <Reveal as="li" key={p.title} delay={i * 80} className={`border-b py-6 sm:border-b-0 sm:px-6 sm:py-8 ${i > 0 ? `sm:border-l ${s.rule}` : "sm:pl-0"} ${s.rule}`}>
              <p className="flex items-center gap-2.5 text-[1rem] font-medium text-paper">
                <span aria-hidden className={`inline-block h-2 w-2 rounded-full border ${i === 2 ? "border-lamp bg-lamp" : "border-paper/50"}`} />
                {p.title}
              </p>
              <p className="mt-2 pl-[18px] text-[0.9375rem] leading-relaxed text-mist">{p.body}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
