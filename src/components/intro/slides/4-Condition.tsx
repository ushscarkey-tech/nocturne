"use client";

import type { Locale } from "@/core/types";
import { at, Bar, C, shown, size, SlideFrame, Station, Terminal, Track, useCopy, type Scene, type SlideProps } from "../kit";

interface Copy {
  title: string;
  body: string;
  /** The app's own question and answers. */
  ask: string;
  levels: [string, string, string];
  math: string;
  english: string;
  long: string;
  short: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    title: "피곤한 날에는 짧게 나눠 \n쉬운 것부터 해요",
    body: "컨디션을 ‘흐림’으로 고르면 50분씩 하던 공부를 25분씩 나누고, 쉬운 과목을 앞에 둬요.",
    ask: "오늘 밤 컨디션은?",
    levels: ["흐림", "보통", "또렷"],
    math: "수학",
    english: "영어",
    long: "50분",
    short: "25분",
  },
  en: {
    title: "On a tired day, \nthe plan gets lighter",
    body: "Choose “Low” and 50-minute stretches become 25, with the easier subject in front.",
    ask: "How are you tonight?",
    levels: ["Low", "Steady", "Sharp"],
    math: "Math",
    english: "English",
    long: "50 min",
    short: "25 min",
  },
  ja: {
    title: "疲れた日は短く分けて、\n簡単な科目から始めます",
    body: "調子を「低め」にすると、50分の勉強が25分ずつになり、簡単な科目が先に来ます。",
    ask: "今夜の調子は？",
    levels: ["低め", "ふつう", "冴えている"],
    math: "数学",
    english: "英語",
    long: "50分",
    short: "25分",
  },
  zh: {
    title: "累的时候分成小段，\n从简单的开始",
    body: "状态选“低迷”，50分钟会拆成25分钟一段，简单的科目排在前面。",
    ask: "今晚状态如何？",
    levels: ["低迷", "平稳", "清醒"],
    math: "数学",
    english: "英语",
    long: "50分钟",
    short: "25分钟",
  },
};

/** Say you are fading and tonight gets lighter: the planner's own answer to a "low" evening. */
export default function Condition({ active }: SlideProps) {
  const c = useCopy(COPY);
  return (
    <SlideFrame active={active} title={c.title} body={c.body} holds={[1700, 900, 900, 7500]}>
      {(scene) => <Lighter {...scene} c={c} />}
    </SlideFrame>
  );
}

// Two halves of each subject: minutes from 19:00 before and after, as the planner lays them.
const HALVES = [
  { subject: "math", first: true, from: 0, to: 30 },
  { subject: "math", first: false, from: 25, to: 90 },
  { subject: "english", first: true, from: 60, to: 0 },
  { subject: "english", first: false, from: 85, to: 60 },
] as const;

function Lighter({ step, wide, h, c }: Scene & { c: Copy }) {
  const s = size(wide);
  const [x0, y0] = wide ? [28, 340] : [22, 134];
  const px = wide ? 8.5 : (h - y0 - 20) / 121;
  const p = (min: number): [number, number] => (wide ? [x0 + min * px, y0] : [x0, y0 + min * px]);
  const b = wide ? { w: 200, h: 76, gap: 12, y: 48, font: 29, label: 25, rx: 14 } : { w: 113, h: 50, gap: 10, y: 30, font: 19, label: 18, rx: 10 };
  const chosen = step >= 2 ? 0 : 1;
  const light = step >= 3;
  const place = (h: (typeof HALVES)[number]) => at(...p(light ? h.to : h.from), 1300, { delay: light && h.subject === "math" ? 150 : 0 });
  const [ex, ey] = p(wide ? 124 : 121);
  return (
    <>
      <text x={0} y={wide ? 22 : 15} fontSize={b.label} fontWeight={600} fill={C.dim}>
        {c.ask}
      </text>
      {c.levels.map((l, i) => (
        <g key={l} style={at(i * (b.w + b.gap), b.y, 0)}>
          <g style={{ transform: step === 1 && i === 0 ? "scale(0.95)" : "none", transformOrigin: `${b.w / 2}px ${b.h / 2}px`, transition: "transform 250ms ease" }}>
            <rect width={b.w} height={b.h} rx={b.rx} fill={i === chosen ? C.paper : C.field} style={{ transition: "fill 250ms ease" }} />
            <text x={b.w / 2} y={b.h / 2 + b.font * 0.36} textAnchor="middle" fontSize={b.font} fontWeight={700} fill={i === chosen ? C.deep : C.dim} style={{ transition: "fill 250ms ease" }}>
              {l}
            </text>
          </g>
        </g>
      ))}
      {/* The fingertip. */}
      <g style={at(b.w / 2 + (wide ? 46 : 26) + (step >= 1 ? 0 : 60), b.y + b.h - (wide ? 14 : 8) + (step >= 1 ? 0 : 40), 600)}>
        <circle r={wide ? 24 : 16} fill={C.paper} fillOpacity={0.55} stroke={C.deep} strokeOpacity={0.35} strokeWidth={2} style={shown(step === 1, 0, 250)} />
      </g>

      <Track wide={wide} x={x0} y={y0} length={(wide ? 124 : 121) * px} />
      <Terminal wide={wide} x={ex} y={ey} />
      {/* Bars under every station, so none is covered while they change places. */}
      {HALVES.map((h, i) => (
        <g key={i} style={place(h)}>
          <Bar wide={wide} length={25 * px + (!light && h.first ? 2 : 0)} color={h.subject === "math" ? C.math : C.english} />
        </g>
      ))}
      {HALVES.map((h, i) => (
        <g key={i} style={place(h)}>
          <g style={shown(h.first || light, 500)}>
            <Station wide={wide} />
            <text x={wide ? -s.station : s.station + 14} y={wide ? -s.above : 8} fontSize={s.name} fontWeight={700} fill={C.paper}>
              {c[h.subject]}
            </text>
            <text x={wide ? -s.station : s.station + 14} y={wide ? s.below : 32} fontSize={s.note} fontWeight={500} fill={light ? C.paper : C.mist}>
              {light ? c.short : c.long}
            </text>
          </g>
        </g>
      ))}
    </>
  );
}
