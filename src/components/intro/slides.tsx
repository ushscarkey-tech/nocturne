"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ConditionDemo } from "@/components/demo/ConditionDemo";
import { ScopeDemo } from "@/components/demo/ScopeDemo";
import { TicketDemo } from "@/components/demo/TicketDemo";
import { Icon, type IconName } from "@/components/ui/Icon";
import { TrainWindow } from "@/components/window/TrainWindow";
import type { Locale } from "@/core/types";
import { useI18n } from "@/i18n";

/** The guide's words: what to do, in the order it is done. */
interface Copy {
  scope: [string, string];
  scopeLines: string[];
  scopeParts: [string, string][];
  scopeEnd: string;
  condition: [string, string];
  tasks: string[];
  ride: [string, string];
  rideTask: string;
  /** What each of the three keys is for, shown as it lights. */
  keys: [string, string, string];
  ticket: [string, string];
}

const COPY: Record<Locale, Copy> = {
  ko: {
    scope: ["시험 범위를 적어요", "시험 날짜까지 넣으면 하루치씩 나눠 줘요."],
    scopeLines: ["1~3단원 2시간", "기출문제 2시간", "오답 정리 1시간"],
    scopeParts: [["월", "1~3단원"], ["화", "1~3단원"], ["수", "기출문제"], ["목", "기출문제"], ["금", "오답 정리"], ["월", "시험"]],
    scopeEnd: "금요일이면 다 끝나요",
    condition: ["오늘 컨디션을 골라요", "피곤하면 가벼운 것부터 나와요."],
    tasks: ["수학 문제집", "영어 단어", "화학 보고서", "국어 지문"],
    ride: ["출발하고 공부해요", "순서는 신경 쓰지 말고 지금 것만 하면 돼요."],
    rideTask: "수학 문제집",
    keys: ["시간이 더 필요할 때", "졸리고 집중이 안 될 때", "오늘은 여기까지 할 때"],
    ticket: ["끝나면 승차권이 나와요", "공부한 밤은 기록에 불이 켜져요."],
  },
  en: {
    scope: ["Write what’s on the exam", "Add the date and it’s split into evenings."],
    scopeLines: ["Chapters 1-3 2h", "Past papers 2h", "Review mistakes 1h"],
    scopeParts: [["Mon", "Chapters 1-3"], ["Tue", "Chapters 1-3"], ["Wed", "Past papers"], ["Thu", "Past papers"], ["Fri", "Review mistakes"], ["Mon", "Exam"]],
    scopeEnd: "All done by Friday",
    condition: ["Say how you feel tonight", "Tired? The light work comes first."],
    tasks: ["Math workbook", "English words", "Chemistry report", "Reading"],
    ride: ["Depart, and study", "Never mind the order. Just do the one in front of you."],
    rideTask: "Math workbook",
    keys: ["When it needs more time", "When you can’t keep your eyes open", "When that’s enough for tonight"],
    ticket: ["Finish, and a ticket prints", "Every night you studied lights up in your record."],
  },
  ja: {
    scope: ["試験範囲を書きます", "試験日も入れると、1日分ずつに分けてくれます。"],
    scopeLines: ["1~3章 2時間", "過去問 2時間", "間違い直し 1時間"],
    scopeParts: [["月", "1~3章"], ["火", "1~3章"], ["水", "過去問"], ["木", "過去問"], ["金", "間違い直し"], ["月", "試験"]],
    scopeEnd: "金曜にはぜんぶ終わります",
    condition: ["今日の調子を選びます", "疲れていたら、軽いものから出てきます。"],
    tasks: ["数学の問題集", "英単語", "化学のレポート", "国語の読解"],
    ride: ["出発したら勉強です", "順番は気にせず、今のものだけで大丈夫。"],
    rideTask: "数学の問題集",
    keys: ["もう少し時間がほしいとき", "眠くて集中できないとき", "今日はここまでにするとき"],
    ticket: ["終わると切符が出ます", "勉強した夜は、記録に明かりがつきます。"],
  },
  zh: {
    scope: ["写下考试范围", "加上考试日期，就会分成每天的份量。"],
    scopeLines: ["1~3章 2小时", "历年真题 2小时", "整理错题 1小时"],
    scopeParts: [["一", "1~3章"], ["二", "1~3章"], ["三", "历年真题"], ["四", "历年真题"], ["五", "整理错题"], ["一", "考试"]],
    scopeEnd: "周五就能全部学完",
    condition: ["选一下今晚的状态", "累了就先排轻松的。"],
    tasks: ["数学习题册", "英语单词", "化学报告", "语文阅读"],
    ride: ["发车，开始学习", "不用管顺序，做眼前这一项就好。"],
    rideTask: "数学习题册",
    keys: ["还需要一点时间的时候", "犯困、学不进去的时候", "今天就到这里的时候"],
    ticket: ["学完会出一张车票", "学习过的夜晚，会在记录里亮起来。"],
  },
};

export const TOTAL = 4;

/** One step of the guide: what to do, and the app doing it. */
export function Slide({ n, active, action }: { n: number; active: boolean; action?: ReactNode }) {
  const { locale } = useI18n();
  const c = COPY[locale] ?? COPY.en;
  const [title, note] = [c.scope, c.condition, c.ride, c.ticket][n];
  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-y-auto px-6 pb-4 pt-4 md:grid md:grid-cols-2 md:items-center md:gap-20 md:px-8">
      <div className="shrink-0">
        <Rise on={active}>
          <h1 className="text-[clamp(1.875rem,4.2vw,3.25rem)] font-extralight leading-[1.2] tracking-[-0.02em] [word-break:keep-all]">{title}</h1>
        </Rise>
        <Rise on={active} delay={140}>
          <p className="mt-3 text-[1.0625rem] leading-relaxed text-paper-dim [word-break:keep-all] md:mt-5 md:text-[1.25rem]">{note}</p>
        </Rise>
        {action && (
          <Rise on={active} delay={420} className="hidden md:block">
            <div className="mt-9">{action}</div>
          </Rise>
        )}
      </div>
      <Rise on={active} delay={260} className="grid min-h-0 flex-1 items-center pt-6 md:pt-0">
        <div>
          {n === 0 && <ScopeDemo key={locale} playing={active} lines={c.scopeLines} parts={c.scopeParts} end={c.scopeEnd} />}
          {n === 1 && <ConditionDemo tasks={c.tasks} playing={active} />}
          {n === 2 && <RideDemo playing={active} task={c.rideTask} keys={c.keys} />}
          {n === 3 && <TicketDemo playing={active} size="md" className="[@media(max-height:740px)]:[zoom:0.66]" />}
        </div>
      </Rise>
      {action && (
        <Rise on={active} delay={420} className="shrink-0 pt-4 md:hidden">
          {action}
        </Rise>
      )}
    </div>
  );
}

function Rise({ on, delay = 0, className = "", children }: { on: boolean; delay?: number; className?: string; children: ReactNode }) {
  // The first slide is on from its first render: wait a frame so that it still plays in.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const up = on && ready;
  return (
    <div className={`transition-[opacity,transform] duration-[800ms] ease-[var(--ease-glide)] ${className}`} style={{ opacity: up ? 1 : 0, transform: up ? "none" : "translateY(18px)", transitionDelay: up ? `${delay}ms` : "0ms" }}>
      {children}
    </div>
  );
}

/** The ride: the real window running, and the three keys there is ever a need for, lit in turn. */
function RideDemo({ playing, task, keys }: { playing: boolean; task: string; keys: readonly string[] }) {
  const { t } = useI18n();
  const [lit, setLit] = useState(0);
  const [left, setLeft] = useState(25 * 60);
  useEffect(() => {
    if (!playing) return;
    void import("@/components/window/engine").then(({ pane }) => pane.run());
    const a = setInterval(() => setLeft((s) => (s > 1 ? s - 1 : 25 * 60)), 1000);
    const b = setInterval(() => setLit((x) => (x + 1) % 3), 2600);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, [playing]);
  const big = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  const marks: [IconName, string][] = [
    ["more", t("rail.key.more")],
    ["tired", t("rail.key.tired")],
    ["leave", t("rail.key.leave")],
  ];
  return (
    <div aria-hidden>
      <div className="relative aspect-[3/2] max-h-[40dvh] w-full overflow-hidden rounded-[6px] bg-black">
        {playing && <TrainWindow framed className="absolute inset-0" words={{ big, small: task }} weather={{ rain: 1, moon: 0, tunnel: 0 }} draw="pan" smooth />}
      </div>
      <div className="mt-6 grid grid-cols-3">
        {marks.map(([icon, label], i) => (
          <div key={icon} className="flex flex-col items-center gap-2">
            <span className={`grid size-[3.25rem] place-items-center rounded-full border transition-[background-color,border-color,color,box-shadow] duration-700 ${lit === i ? "border-transparent bg-card text-ink shadow-[0_0_30px_rgb(255_206_136/0.35)]" : "border-rule text-paper"}`}>
              <Icon name={icon} size={22} />
            </span>
            <span className="text-[0.9375rem] text-paper-dim">{label}</span>
          </div>
        ))}
      </div>
      <p className="relative mt-5 h-7 text-center text-[1.125rem] text-lamp">
        {keys.map((k, i) => (
          <span key={k} className="absolute inset-x-0 transition-opacity duration-700" style={{ opacity: lit === i ? 1 : 0 }}>
            {k}
          </span>
        ))}
      </p>
    </div>
  );
}
