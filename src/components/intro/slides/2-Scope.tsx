"use client";

import type { Locale } from "@/core/types";
import { at, C, shown, size, SlideFrame, Station, Terminal, useCopy, type Scene, type SlideProps } from "../kit";

interface Copy {
  title: string;
  body: string;
  /** The words over the field, as in the goal form. */
  field: string;
  lines: [string, string];
  /** What the lines become, in order; the last one is the review. */
  items: [string, string, string, string, string, string];
  days: [string, string, string, string, string, string, string];
  exam: string;
  finishes: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    title: "시험 범위를 적으면 \n남은 날에 나눠 담아요",
    body: "‘1~4단원’이라고 한 줄만 적어도 단원마다 따로 나누고, 전날에는 총복습을 넣어요.",
    field: "끝내야 할 것",
    lines: ["1~4단원 1시간", "기출문제 1시간"],
    items: ["1단원", "2단원", "3단원", "4단원", "기출문제", "총복습"],
    days: ["화", "수", "목", "금", "토", "일", "월"],
    exam: "생명과학 시험",
    finishes: "일요일에 끝나요",
  },
  en: {
    title: "Your exam topics, \nspread over your days",
    body: "Write “Chapters 1-4” on one line and it becomes four tasks, with a review the day before.",
    field: "What has to be done",
    lines: ["Chapters 1-4, 1 hour", "Past papers 1 hour"],
    items: ["Chapter 1", "Chapter 2", "Chapter 3", "Chapter 4", "Past papers", "Review"],
    days: ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"],
    exam: "Biology",
    finishes: "Done Sunday",
  },
  ja: {
    title: "試験範囲を書くと、\n残りの日に割り振ります",
    body: "「1~4章」と1行書くだけで章ごとに分かれ、前日には総復習が入ります。",
    field: "終わらせること",
    lines: ["1~4章 1時間", "過去問 1時間"],
    items: ["1章", "2章", "3章", "4章", "過去問", "総復習"],
    days: ["火", "水", "木", "金", "土", "日", "月"],
    exam: "生物の試験",
    finishes: "日曜に完了",
  },
  zh: {
    title: "写下考试范围，\n就会分配到剩下的每一天",
    body: "只写一行“1~4章”，也会按章拆开，考前一天再安排总复习。",
    field: "要完成的内容",
    lines: ["1~4章 1小时", "历年真题 1小时"],
    items: ["1章", "2章", "3章", "4章", "历年真题", "总复习"],
    days: ["周二", "周三", "周四", "周五", "周六", "周日", "周一"],
    exam: "生物考试",
    finishes: "周日完成",
  },
};

const LINE = "#4fd0b8";

/** What Nocturne does first: a pasted scope becomes stations on the days before the exam (core/goal). */
export default function Scope({ active }: SlideProps) {
  const c = useCopy(COPY);
  return (
    <SlideFrame active={active} title={c.title} body={c.body} holds={[1100, 1500, 1300, 2000, 6500]}>
      {(scene) => <Spread {...scene} c={c} />}
    </SlideFrame>
  );
}

function Spread({ step, wide, h, c }: Scene & { c: Copy }) {
  const s = size(wide);
  const box = wide ? { w: 440, y: 40, h: 132, row: 50, first: 54, font: 30, label: 25 } : { w: 360, y: 28, h: 78, row: 31, first: 32, font: 20, label: 18 };
  const chip = wide ? { w: 146, h: 50, font: 23 } : { w: 116, h: 34, font: 18 };
  const [x0, y0] = wide ? [71, 360] : [68, 136];
  const gap = wide ? 163 : (h - y0 - 20) / 6;
  const day = (i: number): [number, number] => (wide ? [x0 + i * gap, y0] : [x0, y0 + i * gap]);
  // Where a card waits: on the line of text it was read from, then at its station.
  const cardAt = (i: number): [number, number] => {
    if (step >= 3 || i === 5) {
      const [x, y] = day(i);
      return wide ? [x, y - 68] : [x + 34 + chip.w / 2, y];
    }
    const row = box.y + box.first + (i === 4 ? box.row : 0) - box.font * 0.34;
    if (wide) return [box.w + 96 + (i === 4 ? 0 : i * (chip.w + 10)), row];
    return [box.w - chip.w / 2 - 8 - (i === 4 ? 0 : (3 - i) * 12), row];
  };
  const [ex, ey] = day(6);
  return (
    <>
      <text x={0} y={wide ? 20 : 16} fontSize={box.label} fontWeight={600} fill={C.mist}>
        {c.field}
      </text>
      <rect x={0} y={box.y} width={box.w} height={box.h} rx={wide ? 14 : 10} fill={C.field} />
      {c.lines.map((l, i) => (
        <text key={l} x={wide ? 24 : 16} y={box.y + box.first + i * box.row} fontSize={box.font} fontWeight={500} fill={C.paper} style={shown(step >= 1, i * 350)}>
          {l}
        </text>
      ))}

      {/* The days up to the exam. */}
      <rect
        x={wide ? x0 : x0 - s.line / 2}
        y={wide ? y0 - s.line / 2 : y0}
        width={wide ? gap * 6 : s.line}
        height={wide ? s.line : gap * 6}
        fill={step >= 3 ? LINE : C.track}
        style={{ transition: "fill 700ms ease" }}
      />
      {c.days.map((d, i) => {
        const [x, y] = day(i);
        return (
          <g key={d} style={at(x, y, 0)}>
            {i < 6 && <Station wide={wide} />}
            <text x={wide ? 0 : -30} y={wide ? s.below + 4 : 6} textAnchor={wide ? "middle" : "end"} fontSize={wide ? 25 : 18} fontWeight={600} fill={C.dim}>
              {d}
            </text>
          </g>
        );
      })}
      <Terminal wide={wide} x={ex} y={ey} />
      <text x={wide ? 1120 : ex + 34} y={wide ? ey - 59 : ey + 7} textAnchor={wide ? "end" : "start"} fontSize={wide ? 24 : 21} fontWeight={700} fill={C.paper}>
        {c.exam}
      </text>
      <text x={wide ? 1120 : 360} y={wide ? 118 : day(5)[1] + 6} textAnchor="end" fontSize={wide ? 40 : 18} fontWeight={700} fill={wide ? C.paper : C.dim} style={shown(step >= 4, 300)}>
        {c.finishes}
      </text>

      {c.items.map((item, i) => (
        <g key={item} style={at(...cardAt(i), 950, { delay: step >= 3 ? i * 110 : 0 })}>
          <g style={shown(i === 5 ? step >= 4 : step >= 2, step === 2 ? i * 90 : 0)}>
            <rect x={-chip.w / 2} y={-chip.h / 2} width={chip.w} height={chip.h} rx={wide ? 10 : 8} fill={LINE} stroke={C.ground} strokeWidth={step === 2 ? 2 : 0} />
            <text y={chip.font * 0.36} textAnchor="middle" fontSize={chip.font} fontWeight={700} fill={C.deep}>
              {item}
            </text>
          </g>
        </g>
      ))}
    </>
  );
}
