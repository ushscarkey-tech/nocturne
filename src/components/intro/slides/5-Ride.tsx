"use client";

import { useEffect, useId, useState } from "react";
import type { Locale } from "@/core/types";
import { at, C, shown, size, SlideFrame, Station, Terminal, useCopy, useReducedMotion, type Scene, type SlideProps } from "../kit";

interface Copy {
  title: string;
  body: string;
  math: string;
  english: string;
  left: (min: number) => string;
  terminal: string;
  arrived: string;
  date: string;
  focused: string;
  stops: string;
  stamp: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    title: "공부하면 열차가 달리고, \n끝나면 승차권이 나와요",
    body: "달리는 동안에는 지금 할 일과 남은 시간만 보여요.",
    math: "수학",
    english: "영어",
    left: (n) => `${n}분 남음`,
    terminal: "종착역",
    arrived: "20:55 도착",
    date: "12월 8일",
    focused: "1시간 40분 집중",
    stops: "정거장 4곳",
    stamp: "도착",
  },
  en: {
    title: "Ride while you study, \nend with a ticket",
    body: "On the way you only see what you are doing and how long is left.",
    math: "Math",
    english: "English",
    left: (n) => `${n} min left`,
    terminal: "Last stop",
    arrived: "Arrived 20:55",
    date: "8 Dec",
    focused: "1h 40m focused",
    stops: "4 stops",
    stamp: "Arrived",
  },
  ja: {
    title: "勉強中は列車が走り、\n最後にチケットが出ます",
    body: "走っている間は、今やることと残り時間だけが見えます。",
    math: "数学",
    english: "英語",
    left: (n) => `残り${n}分`,
    terminal: "終着駅",
    arrived: "20:55に到着",
    date: "12月8日",
    focused: "1時間40分集中",
    stops: "4駅停車",
    stamp: "到着",
  },
  zh: {
    title: "学习时列车一直开，\n学完会得到一张车票",
    body: "途中只显示正在学的内容和剩余时间。",
    math: "数学",
    english: "英语",
    left: (n) => `还剩${n}分钟`,
    terminal: "终点站",
    arrived: "20:55到达",
    date: "12月8日",
    focused: "专注1小时40分",
    stops: "4个站点",
    stamp: "到达",
  },
};

const LEG = 1400;

/** The night itself: four stations go by under the train, then the ticket. */
export default function Ride({ active }: SlideProps) {
  const c = useCopy(COPY);
  return (
    <SlideFrame active={active} title={c.title} body={c.body} holds={[700, LEG + 200, LEG + 200, LEG + 200, LEG + 500, 1500, 7000]} tallH={[410, 500]}>
      {(scene) => <Night {...scene} c={c} />}
    </SlideFrame>
  );
}

const SUBJECTS = ["english", "math", "english", "math"] as const;

function Night({ step, wide, h, c }: Scene & { c: Copy }) {
  const s = size(wide);
  const arrived = step >= 5;
  // Steps 1-4 ride to the next station; the station under the train is the one just reached.
  const reached = Math.min(step, 4);
  const leg = Math.max(0, reached - 1);
  const spacing = wide ? 230 : 150;
  const [cx, line] = wide ? [280, 350] : [180, 142];
  const k = Math.min(1.25, (h - 204) / 224);
  const paperAt = wide ? { x: 660, y: 26, k: 1.78 } : { x: 180 - 125 * k, y: 200, k };
  return (
    <>
      <g style={at(cx - reached * spacing, line, LEG, { ease: "cubic-bezier(0.45,0,0.3,1)" })}>
        {SUBJECTS.map((subject, i) => (
          <rect key={i} x={i * spacing} y={-s.line / 2} width={spacing + 1} height={s.line} fill={C[subject]} />
        ))}
        {SUBJECTS.map((subject, i) => (
          <g key={i}>
            <Station wide={wide} x={i * spacing} />
            <text x={i * spacing} y={wide ? 72 : 38} textAnchor="middle" fontSize={wide ? 27 : 18} fontWeight={600} fill={C.dim} style={shown(i >= reached - 1)}>
              {c[subject]}
            </text>
          </g>
        ))}
        <Terminal wide={wide} x={4 * spacing} y={0} />
        <text x={4 * spacing} y={wide ? 72 : 38} textAnchor="middle" fontSize={wide ? 27 : 18} fontWeight={700} fill={C.paper}>
          {c.terminal}
        </text>
      </g>

      <g style={at(cx, line - s.line / 2, 0)}>
        <Train wide={wide}>
          <text y={wide ? -10 : -5} textAnchor="middle" fontSize={wide ? 40 : 25} fontWeight={700} fill={C.paper}>
            {arrived ? c.terminal : c[SUBJECTS[leg]]}
          </text>
          <text y={wide ? 30 : 21} textAnchor="middle" fontSize={wide ? 27 : 18} fontWeight={500} fill={C.dim} className="tabular">
            {arrived ? c.arrived : <Left key={leg} running={step >= 1} text={c.left} />}
          </text>
        </Train>
      </g>

      <g style={at(paperAt.x, paperAt.y, 0, { extra: `scale(${paperAt.k})` })}>
        <TicketPaper c={c} out={arrived} stamped={step >= 6} />
      </g>
    </>
  );
}

/** Minutes running down over one stretch. */
function Left({ running, text }: { running: boolean; text: (min: number) => string }) {
  const reduce = useReducedMotion();
  const [min, setMin] = useState(25);
  useEffect(() => {
    if (!running || reduce) return;
    const id = setInterval(() => setMin((m) => Math.max(1, m - 1)), LEG / 25);
    return () => clearInterval(id);
  }, [running, reduce]);
  return text(min);
}

/** One old carriage from the side, its wheels on the origin; the words go in its big window. */
function Train({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  const k = wide ? 1 : 0.55;
  const [w, h] = [540, 200];
  const top = -h - 20;
  return (
    <>
      <g transform={`scale(${k})`}>
        {[-196, -136, 136, 196].map((x) => (
          <circle key={x} cx={x} cy={-19} r={19} fill="#cfc6ad" stroke={C.deep} strokeWidth={9} />
        ))}
        <rect x={-w / 2} y={top} width={w} height={h - 12} rx={26} fill="#4d8370" />
        <rect x={-w / 2} y={-62} width={w} height={14} fill="#cfc6ad" />
        <rect x={-150} y={top + 24} width={300} height={112} rx={12} fill={C.deep} />
        {[-240, 172].map((x) => (
          <rect key={x} x={x} y={top + 24} width={68} height={82} rx={10} fill={C.paper} />
        ))}
      </g>
      <g transform={`translate(0 ${(top + 80) * k})`}>{children}</g>
    </>
  );
}

const INK = "#1d2226";

/** The night's ticket, coming out of a slot: 250 by 224 units. */
function TicketPaper({ c, out, stamped }: { c: Copy; out: boolean; stamped: boolean }) {
  const clip = useId();
  return (
    <g style={shown(out, 0, 200)}>
      <clipPath id={clip}>
        <rect x={-10} y={0} width={270} height={240} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <g style={at(0, out ? 0 : -232, 1300, { delay: 150, ease: "cubic-bezier(0.3,0,0.2,1)" })}>
          <rect width={250} height={224} rx={8} fill={C.paper} />
          <circle cx={0} cy={132} r={9} fill={C.ground} />
          <circle cx={250} cy={132} r={9} fill={C.ground} />
          <path d="M18 132H232" stroke={INK} strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="4 5" />
          <g fill={INK}>
            <text x={18} y={36} fontSize={17} fontWeight={800}>
              Nocturne
            </text>
            <text x={232} y={36} textAnchor="end" fontSize={16} fontWeight={500}>
              {c.date}
            </text>
            <g className="font-mono" fontSize={31} fontWeight={500} letterSpacing={-1}>
              <text x={17} y={80}>
                19:00
              </text>
              <text x={232} y={80} textAnchor="end">
                20:55
              </text>
            </g>
            <text x={18} y={168} fontSize={16} fontWeight={600}>
              {c.focused}
            </text>
            <text x={18} y={196} fontSize={16} fontWeight={600}>
              {c.stops}
            </text>
          </g>
          {/* The line that was ridden. */}
          {SUBJECTS.map((subject, i) => (
            <rect key={i} x={22 + i * 50} y={99} width={51} height={9} fill={C[subject]} />
          ))}
          {SUBJECTS.map((_, i) => (
            <circle key={i} cx={24 + i * 50} cy={103.5} r={5.5} fill={C.paper} stroke={INK} strokeWidth={2.5} />
          ))}
          <rect x={218} y={96.5} width={14} height={14} rx={3} fill={INK} />
          <g transform="translate(197 180)">
            <g style={{ opacity: stamped ? 0.85 : 0, transform: `rotate(-12deg) scale(${stamped ? 1 : 1.5})`, transition: "opacity 160ms ease, transform 260ms cubic-bezier(0.3,0,0.4,1)" }}>
              <circle r={33} fill="none" stroke="#a3332a" strokeWidth={3.5} />
              <text y={6} textAnchor="middle" fontSize={c.stamp.length > 4 ? 15 : 20} fontWeight={800} fill="#a3332a">
                {c.stamp}
              </text>
            </g>
          </g>
        </g>
      </g>
      <rect x={-14} y={-6} width={278} height={10} rx={5} fill={C.track} />
    </g>
  );
}
