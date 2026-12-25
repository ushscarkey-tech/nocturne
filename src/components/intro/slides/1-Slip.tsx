"use client";

import type { Locale } from "@/core/types";
import { at, Bar, C, shown, size, SlideFrame, Station, Stretch, Terminal, Track, useCopy, Words, type Scene, type SlideProps } from "../kit";

interface Copy {
  title: string;
  body: string;
  subjects: [string, string, string, string];
  over: string;
  end: string;
  noTime: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    title: "한 과목만 길어져도 \n저녁 계획이 어긋나요",
    body: "수학이 70분 더 걸리면 뒤 과목이 모두 밀리고, 마지막 과목은 할 시간이 없어져요.",
    subjects: ["수학", "영어", "국어", "과학"],
    over: "70분 더",
    end: "공부 끝",
    noTime: "할 시간 없음",
  },
  en: {
    title: "One long subject \nupsets the evening",
    body: "Math takes 70 minutes longer, everything after it moves back, and there is no time left for the last one.",
    subjects: ["Math", "English", "History", "Science"],
    over: "70 min over",
    end: "End",
    noTime: "No time left",
  },
  ja: {
    title: "1科目が長引くだけで、\n夜の計画は崩れます",
    body: "数学が70分延びると後ろの科目が全部ずれて、最後の科目をやる時間がなくなります。",
    subjects: ["数学", "英語", "国語", "理科"],
    over: "70分オーバー",
    end: "終了",
    noTime: "時間がない",
  },
  zh: {
    title: "一门课拖长，\n整晚的计划就乱了",
    body: "数学多花70分钟，后面的科目全都顺延，最后一科就没有时间学了。",
    subjects: ["数学", "英语", "语文", "科学"],
    over: "多花70分钟",
    end: "学习结束",
    noTime: "没时间了",
  },
};

/** Trouble: four subjects from 19:00 to 23:00, and the first one takes 70 minutes too long. */
export default function Slip({ active }: SlideProps) {
  const c = useCopy(COPY);
  return (
    <SlideFrame active={active} title={c.title} body={c.body} holds={[1700, 1900, 7000]} wideH={370}>
      {(scene) => <Evening {...scene} c={c} />}
    </SlideFrame>
  );
}

// 50 minutes each with 10 between, as the planner lays them.
const PLANNED = ["20:00", "21:00", "22:00"];
const PUSHED = ["21:10", "22:10", ""];
const COLORS = [C.english, C.korean, C.science];

function Evening({ step, wide, h, c }: Scene & { c: Copy }) {
  const px = wide ? 3.5 : (h - 34) / 300;
  const [x0, y0] = wide ? [28, 96] : [22, 24];
  const p = (min: number): [number, number] => (wide ? [x0 + min * px, y0] : [x0, y0 + min * px]);
  const late = step >= 1;
  const fell = step >= 2;
  const s = size(wide);
  const [ex, ey] = p(240);
  return (
    <>
      <Track wide={wide} x={x0} y={y0} length={240 * px} />
      {/* Math, and the part nobody planned for. */}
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
      <g style={at(ex, ey, 0)}>
        {wide ? (
          <text textAnchor="middle" y={-s.above} fontSize={s.note} fontWeight={600} fill={C.dim}>
            {c.end}
          </text>
        ) : (
          <text x={s.station + 14} y={6} fontSize={s.note} fontWeight={600} fill={C.dim} className="tabular" style={shown(late, 900)}>
            {c.end}
          </text>
        )}
        {wide && (
          <text textAnchor="middle" y={s.below} fontSize={s.note} fontWeight={500} fill={C.mist} className="tabular">
            23:00
          </text>
        )}
      </g>
      {/* Everything after it is pushed along; the last one runs out of evening and drops off the line. */}
      {[0, 1, 2].map((i) => {
        const last = i === 2;
        const [x, y] = p(60 * (i + 1) + (late ? 70 : 0));
        const style = last && fell ? (wide ? at(x + 6, y + 185, 900, { extra: "rotate(5deg)" }) : at(x + 150, y - 8, 900, { extra: "rotate(-7deg)" })) : at(x, y, 1700, { ease: "linear" });
        return (
          <g key={i} style={style}>
            <g style={{ opacity: last && fell ? 0.55 : 1, transition: "opacity 500ms ease" }}>
              <Bar wide={wide} length={50 * px} color={COLORS[i]} />
              <Station wide={wide} />
            </g>
            <Words wide={wide} name={c.subjects[i + 1]} note={last && late ? (fell ? c.noTime : "") : (late ? PUSHED : PLANNED)[i]} noteColor={late ? C.signal : C.mist} />
          </g>
        );
      })}
      <Terminal wide={wide} x={ex} y={ey} />
    </>
  );
}
