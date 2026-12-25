"use client";

import type { Locale } from "@/core/types";
import { at, Bar, C, shown, size, SlideFrame, Station, Stretch, Terminal, Track, useCopy, Words, type Scene, type SlideProps } from "../kit";

interface Copy {
  title: string;
  body: string;
  subjects: [string, string, string, string];
  over: string;
  tonight: string;
  tomorrow: string;
  moved: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    title: "공부가 길어지면 \n남은 계획을 알아서 고쳐요",
    body: "오늘 할 수 있는 과목은 시간만 늦추고, 못 하는 과목은 내일로 옮겨요.",
    subjects: ["수학", "영어", "국어", "과학"],
    over: "70분 더",
    tonight: "오늘 밤",
    tomorrow: "내일",
    moved: "내일로 옮김",
  },
  en: {
    title: "Run over, and the \nrest rearranges itself",
    body: "Subjects that still fit tonight start later. The one that doesn’t moves to tomorrow.",
    subjects: ["Math", "English", "History", "Science"],
    over: "70 min over",
    tonight: "Tonight",
    tomorrow: "Tomorrow",
    moved: "Moved here",
  },
  ja: {
    title: "長引いた分だけ、\n計画を組み直します",
    body: "今夜できる科目は時間を遅らせ、入らない科目は明日に移します。",
    subjects: ["数学", "英語", "国語", "理科"],
    over: "70分オーバー",
    tonight: "今夜",
    tomorrow: "明日",
    moved: "明日に移動",
  },
  zh: {
    title: "学超时了，\n剩下的计划会自动调整",
    body: "今晚还排得下的科目往后挪，排不下的移到明天。",
    subjects: ["数学", "英语", "语文", "科学"],
    over: "多花70分钟",
    tonight: "今晚",
    tomorrow: "明天",
    moved: "移到明天",
  },
};

/** The same evening as the first slide, this time with Nocturne: what fits is moved, what doesn't changes to tomorrow's line. */
export default function Replan({ active }: SlideProps) {
  const c = useCopy(COPY);
  return (
    <SlideFrame active={active} title={c.title} body={c.body} holds={[1700, 2100, 7000]}>
      {(scene) => <TwoLines {...scene} c={c} />}
    </SlideFrame>
  );
}

function TwoLines({ step, wide, h, c }: Scene & { c: Copy }) {
  const px = wide ? 3.3 : (h - 84) / 240;
  const [x0, y0] = wide ? [28, 150] : [22, 64];
  const p = (min: number): [number, number] => (wide ? [x0 + min * px, y0] : [x0, y0 + min * px]);
  // Tomorrow's line starts level with the subject that will change onto it.
  // (a little before it, clear of the words beside the next station).
  const [sx, sy] = wide ? p(174) : [x0, p(190)[1] - 26];
  const [tx, ty] = wide ? [sx, 370] : [208, sy];
  const [ex, ey] = wide ? [1088, ty] : [tx, h - 20];
  const late = step >= 1;
  const done = step >= 2;
  const s = size(wide);
  const label = { fontSize: wide ? 25 : 18, fontWeight: 600, fill: C.mist };
  const lane = s.line * 0.5;
  return (
    <>
      <text x={x0 - s.station} y={wide ? 36 : 22} {...label}>
        {c.tonight}
      </text>
      <text x={wide ? tx - 48 : tx - s.station} y={wide ? ty + 9 : ty - 30} textAnchor={wide ? "end" : "start"} {...label}>
        {c.tomorrow}
      </text>
      {/* The way over to tomorrow's line. */}
      <rect
        x={wide ? sx - lane / 2 : sx}
        y={wide ? sy : sy - lane / 2}
        width={wide ? lane : tx - sx}
        height={wide ? ty - sy : lane}
        fill={C.track}
        style={{ transform: late ? "none" : wide ? "scaleY(0)" : "scaleX(0)", transformOrigin: `${sx}px ${sy}px`, transition: "transform 500ms var(--ease-glide)" }}
      />
      <Track wide={wide} x={x0} y={y0} length={240 * px} />
      <Track wide={wide} x={tx} y={ty} length={wide ? ex - tx : ey - ty} />
      <Terminal wide={wide} x={ex} y={ey} />

      {/* Science first, so the others pass over the junction. */}
      <g style={at(...(late ? ([tx, ty] as [number, number]) : p(180)), 1100, { delay: 350 })}>
        <Bar wide={wide} length={50 * px} color={C.science} />
        <Station wide={wide} />
        {/* Beside the way over, not on it. */}
        <Words wide={wide} name={c.subjects[3]} style={at(wide && late ? s.station + 18 : 0, 0)} />
        <text x={wide ? -s.station : s.station + 14} y={wide ? s.below : 32} fontSize={s.note} fontWeight={500} fill={done ? C.paper : C.mist} className="tabular">
          {late ? done && c.moved : "22:00"}
        </text>
      </g>
      <g style={at(...p(50), 0)}>
        {/* From a little inside the planned part, so no seam shows. */}
        <g transform={wide ? "translate(-8 0)" : "translate(0 -8)"}>
          <Bar wide={wide} length={70 * px + 8} color={C.math} style={{ transform: late ? "none" : wide ? "scaleX(0)" : "scaleY(0)", transition: "transform 1700ms linear" }} />
        </g>
        <text x={wide ? 14 : s.station + 14} y={wide ? -s.above : 35 * px + 8} fontSize={wide ? 28 : 19} fontWeight={700} fill={C.math} style={shown(late, 1250)}>
          {c.over}
        </text>
      </g>
      <g style={at(...p(0), 0)}>
        <Stretch wide={wide} length={50 * px} color={C.math} name={c.subjects[0]} note="19:00" />
      </g>
      {[C.english, C.korean].map((color, i) => (
        <g key={color} style={at(...p(60 * (i + 1) + (late ? 70 : 0)), 1700, { ease: "linear" })}>
          <Stretch wide={wide} length={50 * px} color={color} name={c.subjects[i + 1]} note={(late ? ["21:10", "22:10"] : ["20:00", "21:00"])[i]} noteColor={done ? C.paper : C.mist} />
        </g>
      ))}
      <Terminal wide={wide} x={p(240)[0]} y={p(240)[1]} />
    </>
  );
}
