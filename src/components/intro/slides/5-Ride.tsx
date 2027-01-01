"use client";

import { useEffect, useId, useState } from "react";
import type { Locale } from "@/core/types";
import { at, C, shown, size, SlideFrame, Station, Terminal, useCopy, useReducedMotion, type Scene, type SlideProps } from "../kit";

interface Copy {
  title: string;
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
    title: "달리는 동안은 시간만, \n도착하면 승차권 한 장",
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
    <SlideFrame active={active} title={c.title} holds={[700, LEG + 200, LEG + 200, LEG + 200, LEG + 500, 1500, 7000]} tallH={[410, 500]}>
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
            <text x={i * spacing} y={wide ? 72 : 38} textAnchor="middle" fontSize={wide ? 27 : 18} fontWeight={400} fill={C.dim} style={shown(i >= reached - 1)}>
              {c[subject]}
            </text>
          </g>
        ))}
        <Terminal wide={wide} x={4 * spacing} y={0} />
        <text x={4 * spacing} y={wide ? 72 : 38} textAnchor="middle" fontSize={wide ? 27 : 18} fontWeight={400} fill={C.paper}>
          {c.terminal}
        </text>
      </g>

      <g style={at(cx, line - s.line / 2, 0)}>
        <Train wide={wide}>
          <text y={wide ? -10 : -5} textAnchor="middle" fontSize={wide ? 44 : 27} fontWeight={400} fill={C.paper}>
            {arrived ? c.terminal : c[SUBJECTS[leg]]}
          </text>
          <text y={wide ? 30 : 21} textAnchor="middle" fontSize={wide ? 25 : 18} fontWeight={400} fill={C.dim} className="tabular">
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

/** The train, as far as you see it at night: a light on the line, and the words over it. */
function Train({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  const w = wide ? 120 : 64;
  return (
    <>
      <rect x={-w / 2} y={wide ? -1 : -0.5} width={w} height={wide ? 7 : 5} rx={3.5} fill="#ffe9c2" style={{ filter: "drop-shadow(0 0 12px rgb(255 206 136 / .8))" }} />
      <g transform={`translate(0 ${wide ? -112 : -56})`}>{children}</g>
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
          <rect width={250} height={224} rx={3} fill={C.paper} />
          <circle cx={0} cy={132} r={9} fill={C.ground} />
          <circle cx={250} cy={132} r={9} fill={C.ground} />
          <path d="M18 132H232" stroke={INK} strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="4 5" />
          <g fill={INK}>
            <text x={18} y={36} fontSize={17} fontWeight={400}>
              Nocturne
            </text>
            <text x={232} y={36} textAnchor="end" fontSize={16} fontWeight={500}>
              {c.date}
            </text>
            <g className="font-sign" fontSize={38} fontWeight={300} letterSpacing={-1}>
              <text x={17} y={80}>
                19:00
              </text>
              <text x={232} y={80} textAnchor="end">
                20:55
              </text>
            </g>
            <text x={18} y={168} fontSize={16} fontWeight={400}>
              {c.focused}
            </text>
            <text x={18} y={196} fontSize={16} fontWeight={400}>
              {c.stops}
            </text>
          </g>
          {/* The line that was ridden. */}
          {SUBJECTS.map((subject, i) => (
            <rect key={i} x={22 + i * 50} y={102} width={48} height={3} fill={C[subject]} />
          ))}
          <g transform="translate(197 180)">
            <g style={{ opacity: stamped ? 0.85 : 0, transform: `rotate(-12deg) scale(${stamped ? 1 : 1.5})`, transition: "opacity 160ms ease, transform 260ms cubic-bezier(0.3,0,0.4,1)" }}>
              <circle r={33} fill="none" stroke="#a3332a" strokeWidth={1.8} />
              <text y={6} textAnchor="middle" fontSize={c.stamp.length > 4 ? 15 : 20} fontWeight={400} fill="#a3332a">
                {c.stamp}
              </text>
            </g>
          </g>
        </g>
      </g>
      <rect x={-14} y={-4} width={278} height={5} rx={2.5} fill="#000" stroke="#d8b988" strokeOpacity={0.5} strokeWidth={1} />
    </g>
  );
}
