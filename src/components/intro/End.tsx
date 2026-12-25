"use client";

import type { Locale } from "@/core/types";
import { Button } from "@/components/ui/Button";
import { at, C, shown, size, SlideFrame, Station, Terminal, useCopy, type Scene, type SlideProps } from "./kit";

interface Copy {
  title: string;
  body: string;
  start: string;
  again: string;
  today: string;
  /** Three goals, nearest first, and how the app counts the days to each. */
  goals: [string, string, string];
  days: [string, string, string];
}

const COPY: Record<Locale, Copy> = {
  ko: {
    title: "어떤 시험을 \n준비하고 있나요?",
    body: "공부할 수 있는 시간과 시험 범위만 적으면 오늘 할 공부가 정해져요.",
    start: "시작하기",
    again: "처음부터 다시 보기",
    today: "오늘",
    goals: ["생명과학 시험", "영어 발표", "수학 기말고사"],
    days: ["D-6", "D-13", "D-20"],
  },
  en: {
    title: "What are you studying for?",
    body: "Enter when you can study and what the exam covers, and today’s work is decided.",
    start: "Get started",
    again: "Watch again",
    today: "Today",
    goals: ["Biology exam", "English talk", "Math final"],
    days: ["6 days left", "13 days left", "20 days left"],
  },
  ja: {
    title: "どんな試験の\n準備をしていますか？",
    body: "勉強できる時間と試験範囲を書けば、今日やることが決まります。",
    start: "はじめる",
    again: "最初から見る",
    today: "今日",
    goals: ["生物の試験", "英語の発表", "数学の期末"],
    days: ["あと6日", "あと13日", "あと20日"],
  },
  zh: {
    title: "你在准备什么考试？",
    body: "填好学习时间和考试范围，就知道今天学什么。",
    start: "开始",
    again: "从头再看",
    today: "今天",
    goals: ["生物考试", "英语演讲", "数学期末"],
    days: ["还有6天", "还有13天", "还有20天"],
  },
};

/** The last slide: the way in. */
export function End({ active, onStart, onRestart }: SlideProps & { onStart: () => void; onRestart: () => void }) {
  const c = useCopy(COPY);
  return (
    <SlideFrame
      active={active}
      title={c.title}
      body={c.body}
      holds={[60, 60000]}
      wideH={330}
      tallH={[240, 240]}
      action={
        <div className="flex flex-col items-stretch gap-1 pb-1 pt-4 md:flex-row md:items-center md:gap-3 md:pt-7">
          <Button variant="primary" size="lg" className="md:min-w-48" onClick={onStart}>
            {c.start}
          </Button>
          <Button variant="ghost" size="md" onClick={onRestart}>
            {c.again}
          </Button>
        </div>
      }
    >
      {(scene) => <GoalMap {...scene} c={c} />}
    </SlideFrame>
  );
}

/** Every goal as a line leaving today, each to its own terminal. */
function GoalMap({ step, wide, c }: Scene & { c: Copy }) {
  const s = size(wide);
  const g = wide
    ? { x: 28, mid: 170, lane: 38, w: 28, off: 116, turn: 130, ends: [420, 600, 780], text: 48, name: 34, note: 25 }
    : { x: 16, mid: 120, lane: 21, w: 15, off: 78, turn: 56, ends: [128, 182, 222], text: 26, name: 20, note: 18 };
  const lines = [
    { color: C.english, y: g.mid, end: g.mid, stops: 2 },
    { color: C.korean, y: g.mid + g.lane, end: g.mid + g.off, stops: wide ? 3 : 2 },
    { color: C.math, y: g.mid - g.lane, end: g.mid - g.off, stops: wide ? 4 : 3 },
  ];
  const on = step >= 1;
  return (
    <>
      {lines.map((l, i) => {
        const bend = Math.abs(l.end - l.y);
        const from = g.turn + bend;
        const end = g.ends[i];
        const first = i === 0 ? (wide ? g.turn : 54) : from + (wide ? 10 : 4);
        return (
          <g key={l.color}>
            <path
              d={`M${g.x} ${l.y}H${g.turn}L${from} ${l.end}H${end}`}
              fill="none"
              stroke={l.color}
              strokeWidth={g.w}
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={on ? 0 : 1}
              style={{ transition: `stroke-dashoffset 1500ms var(--ease-glide) ${i * 250}ms` }}
            />
            <g style={shown(on, 700 + i * 250)}>
              {Array.from({ length: l.stops }, (_, n) => (
                <Station key={n} wide={wide} scale={0.72} x={first + ((end - first) * n) / l.stops} y={l.end} />
              ))}
            </g>
            <g style={shown(on, 1100 + i * 250)}>
              <Terminal wide={wide} x={end} y={l.end} />
              <g style={at(end + g.text, l.end, 0)}>
                <text y={wide ? 0 : -1} fontSize={g.name} fontWeight={700} fill={C.paper}>
                  {c.goals[i]}
                </text>
                <text y={wide ? 34 : 22} fontSize={g.note} fontWeight={500} fill={C.dim} className="tabular">
                  {c.days[i]}
                </text>
              </g>
            </g>
          </g>
        );
      })}
      {/* Today, where all of them stop. */}
      <rect x={g.x - s.station} y={g.mid - g.lane - s.station} width={s.station * 2} height={g.lane * 2 + s.station * 2} rx={s.station} fill={C.paper} stroke={C.ground} strokeWidth={s.ring} />
      <text x={g.x - s.station} y={g.mid - g.lane - s.station - (wide ? 18 : 12)} fontSize={g.name} fontWeight={700} fill={C.paper}>
        {c.today}
      </text>
    </>
  );
}
