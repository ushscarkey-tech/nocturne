"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/core/types";
import { Eyebrow, Reveal, SectionHead, styles as s, useCopy, useInView, useReducedMotion } from "./kit";

/*
 * How it works: tonight's line re-planning itself, three times over.
 * Service Time 19:40–23:30. Minutes below count from 19:40. A Station Stop
 * follows each station (10 min after 45 min or more, else 5), as in the app.
 *
 *   base  수학 0–60 · 영어 독해 70–110 · 화학 115–165 · 한국사 175–205 · 영어 단어 210–230
 *   A  at 20:38, 시간 연장 +15: 수학 to 75; the next three +15; 영어 단어 would end 23:45 → tomorrow's train.
 *   B  at 20:20, 일찍 도착: 수학 ends; the rest 25 min earlier; 25 min spare before 23:30.
 *   C  at 20:30, a task due tonight (20 min) boards after 수학; the rest +25; 영어 단어 → tomorrow.
 */

type Id = "m" | "r" | "c" | "h" | "v" | "s";
type Tone = "active" | "done" | "plan" | "moved" | "over" | "tomorrow" | "new";
type Place = "col" | "tray" | "incoming" | "hidden";
interface Bar {
  id: Id;
  start: number;
  min: number;
  tone: Tone;
  place: Place;
  fill?: number;
}
type Stage = "before" | "shift" | "settle";
interface Script {
  now: number;
  bars: Record<Stage, Bar[]>;
  gap?: [number, number];
  spare?: [number, number];
}

const base = (fill: number): Bar[] => [
  { id: "m", start: 0, min: 60, tone: "active", place: "col", fill },
  { id: "r", start: 70, min: 40, tone: "plan", place: "col" },
  { id: "c", start: 115, min: 50, tone: "plan", place: "col" },
  { id: "h", start: 175, min: 30, tone: "plan", place: "col" },
  { id: "v", start: 210, min: 20, tone: "plan", place: "col" },
  { id: "s", start: 70, min: 20, tone: "new", place: "hidden" },
];

const SCRIPTS: [Script, Script, Script] = [
  {
    now: 58,
    bars: {
      before: base(58),
      shift: [
        { id: "m", start: 0, min: 75, tone: "active", place: "col", fill: 58 },
        { id: "r", start: 85, min: 40, tone: "moved", place: "col" },
        { id: "c", start: 130, min: 50, tone: "moved", place: "col" },
        { id: "h", start: 190, min: 30, tone: "moved", place: "col" },
        { id: "v", start: 225, min: 20, tone: "over", place: "col" },
        { id: "s", start: 70, min: 20, tone: "new", place: "hidden" },
      ],
      settle: [
        { id: "m", start: 0, min: 75, tone: "active", place: "col", fill: 58 },
        { id: "r", start: 85, min: 40, tone: "moved", place: "col" },
        { id: "c", start: 130, min: 50, tone: "moved", place: "col" },
        { id: "h", start: 190, min: 30, tone: "moved", place: "col" },
        { id: "v", start: 225, min: 20, tone: "tomorrow", place: "tray" },
        { id: "s", start: 70, min: 20, tone: "new", place: "hidden" },
      ],
    },
  },
  {
    now: 40,
    gap: [40, 70],
    spare: [205, 230],
    bars: {
      before: base(40),
      shift: [
        { id: "m", start: 0, min: 40, tone: "done", place: "col", fill: 40 },
        { id: "r", start: 70, min: 40, tone: "plan", place: "col" },
        { id: "c", start: 115, min: 50, tone: "plan", place: "col" },
        { id: "h", start: 175, min: 30, tone: "plan", place: "col" },
        { id: "v", start: 210, min: 20, tone: "plan", place: "col" },
        { id: "s", start: 70, min: 20, tone: "new", place: "hidden" },
      ],
      settle: [
        { id: "m", start: 0, min: 40, tone: "done", place: "col", fill: 40 },
        { id: "r", start: 45, min: 40, tone: "moved", place: "col" },
        { id: "c", start: 90, min: 50, tone: "moved", place: "col" },
        { id: "h", start: 150, min: 30, tone: "moved", place: "col" },
        { id: "v", start: 185, min: 20, tone: "moved", place: "col" },
        { id: "s", start: 70, min: 20, tone: "new", place: "hidden" },
      ],
    },
  },
  {
    now: 50,
    bars: {
      before: [...base(50).slice(0, 5), { id: "s", start: 70, min: 20, tone: "new", place: "incoming" }],
      shift: [
        { id: "m", start: 0, min: 60, tone: "active", place: "col", fill: 50 },
        { id: "r", start: 95, min: 40, tone: "moved", place: "col" },
        { id: "c", start: 140, min: 50, tone: "moved", place: "col" },
        { id: "h", start: 200, min: 30, tone: "moved", place: "col" },
        { id: "v", start: 235, min: 20, tone: "over", place: "col" },
        { id: "s", start: 70, min: 20, tone: "new", place: "col" },
      ],
      settle: [
        { id: "m", start: 0, min: 60, tone: "active", place: "col", fill: 50 },
        { id: "r", start: 95, min: 40, tone: "moved", place: "col" },
        { id: "c", start: 140, min: 50, tone: "moved", place: "col" },
        { id: "h", start: 200, min: 30, tone: "moved", place: "col" },
        { id: "v", start: 235, min: 20, tone: "tomorrow", place: "tray" },
        { id: "s", start: 70, min: 20, tone: "new", place: "col" },
      ],
    },
  },
];

const ORDER: Id[] = ["m", "s", "r", "c", "h", "v"];
const SERVICE_END = 230;
const hm = (t: number) => {
  const m = 19 * 60 + 40 + t;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

interface Scenario {
  caption: string;
  action: string;
  board: [string, string];
}
interface Copy {
  eyebrow: string;
  title: string;
  lead: string;
  now: string;
  tray: string;
  end: string;
  gap: string;
  spare: string;
  signal: string;
  newTask: string;
  dur: (m: number) => string;
  titles: Record<Id, string>;
  scenarios: [Scenario, Scenario, Scenario];
  steps: { title: string; body: string }[];
  summary: string;
}

const COPY: Record<Locale, Copy> = {
  ko: {
    eyebrow: "작동 방식 · 실시간 재조정",
    title: "계획이 틀어지면, 노선이 알아서 다시 맞춰집니다.",
    lead: "손으로 다시 짤 필요가 없어요. 무슨 일이 있었는지만 알려 주면 남은 정거장이 운행 시간 안에서 다시 놓이고, 무엇이 바뀌었는지 바로 보여 줘요.",
    now: "지금",
    tray: "내일 열차",
    end: "운행 종료",
    gap: "빈 30분",
    spare: "여유 25분",
    signal: "신호 변경",
    newTask: "새 할 일 · 오늘 마감",
    dur: (m) => `${m}분`,
    titles: { m: "수학 문제집", r: "영어 독해", c: "화학 보고서", h: "한국사", v: "영어 단어", s: "수행평가" },
    scenarios: [
      { caption: "수학이 예상보다 길어져요", action: "시간 연장 +15분", board: ["뒤 정거장 3곳 15분씩 뒤로", "영어 단어 → 내일 열차"] },
      { caption: "수학을 일찍 끝냈어요", action: "일찍 도착", board: ["뒤 정거장 4곳 25분 당겨짐", "23:05 도착 · 25분 여유"] },
      { caption: "오늘 마감인 일이 생겼어요", action: "", board: ["수행평가 20:50 승차", "영어 단어 → 내일 열차"] },
    ],
    steps: [
      { title: "할 일이 노선이 됩니다", body: "마감, 중요도, 예상 시간을 보고 내가 정한 운행 시간(Service Time) 안에 정거장을 놓아요. 정거장 하나가 집중 한 구간이에요." },
      { title: "밤사이 다시 계산합니다", body: "늦어짐, 일찍 끝남, 시간 연장, 중간에 생긴 할 일. 무슨 일이 생겨도 뒤 노선이 스스로 다시 짜여요." },
      { title: "바뀐 점은 안내판에 뜹니다", body: "무엇이 어디로 옮겨졌는지 ‘신호 변경’으로 알려 줘요. 오늘 못 들어간 일은 지워지지 않고 내일 열차로 갑니다." },
    ],
    summary:
      "그림 설명: 19:40부터 23:30까지의 공부 노선. 수학이 15분 길어지면 뒤 정거장이 밀리고 영어 단어는 내일 열차로 옮겨 가요. 수학을 일찍 끝내면 뒤 정거장이 25분 당겨져 여유가 생겨요. 오늘 마감인 할 일이 생기면 노선에 끼워 넣고, 넘치는 일은 내일로 보내요.",
  },
  en: {
    eyebrow: "How it works · live re-routing",
    title: "When the plan slips, the line re-plans itself.",
    lead: "Nothing to redo by hand. Tell it what happened and the stations left tonight are placed again inside your study hours, with every change shown to you.",
    now: "Now",
    tray: "Tomorrow's train",
    end: "Service ends",
    gap: "30 min empty",
    spare: "25 min spare",
    signal: "Signal change",
    newTask: "New task · due tonight",
    dur: (m) => `${m}m`,
    titles: { m: "Math set", r: "Reading", c: "Chem report", h: "History", v: "Vocab", s: "Lab task" },
    scenarios: [
      { caption: "Math is running over", action: "More time +15 min", board: ["3 later stops move 15 min", "Vocab → tomorrow's train"] },
      { caption: "Math finished early", action: "Finish early", board: ["4 later stops 25 min earlier", "Arrive 23:05 · 25 min spare"] },
      { caption: "Something due tonight comes in", action: "", board: ["Lab task boards at 20:50", "Vocab → tomorrow's train"] },
    ],
    steps: [
      {
        title: "Your tasks become a line",
        body: "Deadlines, importance and estimated time decide where each station goes, inside the Service Time you set. One station is one focus block.",
      },
      {
        title: "It re-plans through the night",
        body: "Running late, finishing early, needing more time, a task that turns up mid-evening: whatever happens, the rest of the line re-plans itself.",
      },
      { title: "Changes show on the board", body: "A “Signal change” board says what moved where. Whatever no longer fits tonight isn't deleted; it moves to tomorrow's train." },
    ],
    summary:
      "Illustration: a study line from 19:40 to 23:30. When math runs 15 minutes over, the later stations move back and vocab moves to tomorrow's train. When math finishes early, the rest moves 25 minutes earlier, leaving time spare. When a task due tonight arrives, it is fitted in and what overflows goes to tomorrow.",
  },
  ja: {
    eyebrow: "しくみ · リアルタイム再計画",
    title: "計画がずれたら、路線が自分で組み直します。",
    lead: "手で組み直す必要はありません。起きたことを伝えるだけで、残りの駅が運行時間の中に置き直され、何が変わったかがすぐにわかります。",
    now: "いま",
    tray: "明日の列車",
    end: "運行終了",
    gap: "空き 30分",
    spare: "余裕 25分",
    signal: "信号変更",
    newTask: "新しいタスク · 今日締切",
    dur: (m) => `${m}分`,
    titles: { m: "数学", r: "英語読解", c: "化学レポート", h: "日本史", v: "英単語", s: "理科課題" },
    scenarios: [
      { caption: "数学が予定より長引く", action: "もっと時間 +15分", board: ["後ろの駅 3つ 15分ずつ後へ", "英単語 → 明日の列車"] },
      { caption: "数学が早く終わった", action: "早く終わる", board: ["後ろの駅 4つ 25分前へ", "23:05 着 · 25分の余裕"] },
      { caption: "今日締切のタスクが入った", action: "", board: ["理科課題 20:50 乗車", "英単語 → 明日の列車"] },
    ],
    steps: [
      { title: "タスクが路線になる", body: "締切・重要度・見込み時間から、自分で決めた運行時間（Service Time）の中に駅を置きます。駅ひとつが集中ひと区間です。" },
      { title: "夜のあいだ計算し直す", body: "遅れ、早めの終了、時間の延長、途中で増えたタスク。何が起きても、後ろの路線が自分で組み直されます。" },
      { title: "変わったことは案内板に", body: "何がどこへ移ったかを「信号変更」で知らせます。今夜入りきらないものは消えずに明日の列車へ。" },
    ],
    summary:
      "図の説明：19:40から23:30までの勉強の路線。数学が15分延びると後ろの駅が下がり、英単語は明日の列車へ。数学が早く終わると残りが25分前に詰まり、余裕が生まれます。今日締切のタスクが来ると路線に組み込み、あふれた分は明日へ送ります。",
  },
  zh: {
    eyebrow: "原理 · 实时重排",
    title: "计划被打乱，线路会自己重新排好。",
    lead: "不用手动重排。告诉它发生了什么，今晚剩下的站就会在你的学习时段里重新安排，改了什么一目了然。",
    now: "现在",
    tray: "明天的列车",
    end: "运行结束",
    gap: "空出 30 分",
    spare: "余 25 分",
    signal: "信号变更",
    newTask: "新待办 · 今晚截止",
    dur: (m) => `${m}分`,
    titles: { m: "数学习题", r: "英语阅读", c: "化学报告", h: "历史", v: "英语单词", s: "科学作业" },
    scenarios: [
      { caption: "数学超时了", action: "更多时间 +15分", board: ["后面 3 站各推后 15 分钟", "英语单词 → 明天的列车"] },
      { caption: "数学提前做完了", action: "提前完成", board: ["后面 4 站提前 25 分钟", "23:05 到达 · 余 25 分钟"] },
      { caption: "来了一件今晚截止的事", action: "", board: ["科学作业 20:50 上车", "英语单词 → 明天的列车"] },
    ],
    steps: [
      { title: "待办变成一条线路", body: "根据截止时间、重要程度和预计用时，把每一站排进你设定的运行时间（Service Time）。一站就是一段专注。" },
      { title: "整晚都在重新计算", body: "拖延、提前完成、需要更多时间、半路冒出的新任务——无论发生什么，后面的线路都会自己重排。" },
      { title: "变化显示在看板上", body: "“信号变更”看板告诉你什么移到了哪里。今晚放不下的不会被删掉，而是移到明天的列车。" },
    ],
    summary:
      "图示：19:40 到 23:30 的学习线路。数学超时 15 分钟，后面的站顺延，英语单词移到明天的列车；数学提前完成，其余各站提前 25 分钟，留出空余；来了今晚截止的任务，就插进线路，放不下的移到明天。",
  },
};

// ---- Geometry: two drawings of the same night, scaled to fit. -------------

type Layout = "h" | "v";
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
const GEO = {
  h: { W: 1040, H: 404, X0: 44, K: 3.75, BY: 132, BH: 58, TRAY: { x: 44, y: 284, w: 380, h: 74 }, BOARD: { x: 588, y: 284, w: 408 } },
  v: { W: 360, H: 748, Y0: 124, K: 1.5, CX: 76, CW: 150, TRAY: { x: 16, y: 670, w: 328, h: 56 }, BOARD: { x: 16, y: 528, w: 328 } },
} as const;

function rectOf(L: Layout, b: Bar): Rect {
  if (L === "h") {
    const g = GEO.h;
    const w = b.min * g.K - 4;
    if (b.place === "tray") return { x: g.TRAY.x + 10, y: g.TRAY.y + 8, w, h: g.BH };
    if (b.place === "incoming" || b.place === "hidden") return { x: g.X0 + b.start * g.K, y: 62, w, h: g.BH - 10 };
    return { x: g.X0 + b.start * g.K, y: g.BY, w, h: g.BH };
  }
  const g = GEO.v;
  const h = b.min * g.K - 3;
  if (b.place === "tray") return { x: g.TRAY.x + 10, y: g.TRAY.y + 12, w: g.CW, h };
  if (b.place === "incoming" || b.place === "hidden") return { x: 236, y: g.Y0 + b.start * g.K, w: 108, h };
  return { x: g.CX, y: g.Y0 + b.start * g.K, w: g.CW, h };
}
const along = (L: Layout, t: number) => (L === "h" ? GEO.h.X0 + t * GEO.h.K : GEO.v.Y0 + t * GEO.v.K);

const TONE: Record<Tone, { bg: string; ink: string; edge: string; label: string }> = {
  active: { bg: "#e9dfc9", ink: "#1d2226", edge: "#dcae6a", label: "#e8b872" },
  done: { bg: "#34342e", ink: "#cdc3ae", edge: "#a7844f", label: "#8f978f" },
  plan: { bg: "#e2d8c2", ink: "#1d2226", edge: "#b3a88f", label: "#cdc3ae" },
  moved: { bg: "#e9dfc9", ink: "#1d2226", edge: "#e8b872", label: "#e8b872" },
  over: { bg: "#d9c9b6", ink: "#1d2226", edge: "#c98a7a", label: "#c98a7a" },
  tomorrow: { bg: "#232a30", ink: "#cdc3ae", edge: "#c98a7a", label: "#c98a7a" },
  new: { bg: "#e9dfc9", ink: "#1d2226", edge: "#c98a7a", label: "#e8b872" },
};

const PHASES = ["out", "in", "press", "shift", "settle", "board"] as const;
type Phase = (typeof PHASES)[number];
const PHASE_MS = [380, 1500, 800, 1500, 1300, 3000];
const EASE = "cubic-bezier(0.22,1,0.36,1)";

const mdQuery = "(min-width: 768px)";
const subscribeMd = (fn: () => void) => {
  const m = window.matchMedia(mdQuery);
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};

/** Steps through the three scenarios while on screen; holds the last frame for reduced motion. */
function useLoop(running: boolean) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!running || reduce) return;
    let i = step;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(
        () => {
          i = (i + 1) % (PHASES.length * 3);
          setStep(i);
          next();
        },
        PHASE_MS[i % PHASES.length],
      );
    };
    next();
    return () => clearTimeout(timer);
    // Resume from where it paused; `step` is read once per start on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, reduce]);
  return reduce ? PHASES.length - 1 : step;
}

function LineDrawing({ layout, c, running }: { layout: Layout; c: Copy; running: boolean }) {
  const step = useLoop(running);
  const g = GEO[layout];
  const k = Math.floor(step / PHASES.length);
  const phase: Phase = PHASES[step % PHASES.length];
  const shownK = phase === "out" ? (k + 2) % 3 : k;
  const shownPhase: Phase = phase === "out" ? "board" : phase;
  const script = SCRIPTS[shownK];
  const sc = c.scenarios[shownK];
  const stage: Stage = shownPhase === "shift" ? "shift" : shownPhase === "settle" || shownPhase === "board" ? "settle" : "before";
  const bars = ORDER.map((id) => script.bars[stage].find((b) => b.id === id)!);
  const snap = phase === "in";
  const pressed = shownPhase !== "in";
  const boardOn = shownPhase === "board";
  const H = layout === "h";
  const endPos = along(layout, SERVICE_END);
  const nowPos = along(layout, script.now);

  const band = (range: [number, number] | undefined, label: string, on: boolean, delay = 0) => {
    if (!range) return null;
    const a = along(layout, range[0]);
    const b = along(layout, range[1]);
    const r = H ? { left: a, top: GEO.h.BY, width: b - a - 4, height: GEO.h.BH } : { left: GEO.v.CX, top: a, width: GEO.v.CW, height: b - a - 3 };
    return (
      <div
        className="absolute flex items-center justify-center rounded-[2px] border border-dashed text-center font-mono text-[11px] leading-tight tracking-[0.06em]"
        style={{
          ...r,
          borderColor: "#5a7466",
          background: "#2d3d3566",
          color: "#cdc3ae",
          opacity: on ? 1 : 0,
          transition: snap ? "none" : `opacity 450ms ease ${on ? delay : 0}ms`,
        }}
      >
        {label}
      </div>
    );
  };

  return (
    <div className="absolute inset-0" style={{ opacity: phase === "out" ? 0 : 1, transition: `opacity ${phase === "out" ? 320 : 480}ms ease` }}>
      {/* Which scenario, what happened, and the time. */}
      <div className="absolute flex items-center justify-between gap-3" style={{ left: H ? 44 : 16, right: H ? 44 : 16, top: H ? 18 : 16 }}>
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 gap-[4px]">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-[7px] w-[7px] rounded-[1px]" style={{ background: i === shownK ? "#dcae6a" : "#222d38" }} />
            ))}
          </div>
          <span className={`truncate font-medium text-paper ${H ? "text-[16px]" : "text-[15px]"}`}>{sc.caption}</span>
        </div>
        <span className="shrink-0 font-mono text-[12px] tracking-[0.1em]" style={{ color: "#e8b872" }}>
          {c.now} {hm(script.now)}
        </span>
      </div>
      <div className="absolute h-px" style={{ left: H ? 44 : 16, right: H ? 44 : 16, top: H ? 48 : 46, background: "#1a232d" }} />

      {/* What happened: a key pressed, or a new task arriving. */}
      {shownK < 2 ? (
        <div className="absolute" style={{ left: H ? 44 : 16, top: H ? 64 : 62 }}>
          <div
            className="flex h-9 items-center justify-center rounded-[3px] border px-3.5 text-[13px] font-medium"
            style={{
              background: pressed ? "#dcae6a" : "#0e1216",
              color: pressed ? "#1b1a16" : "#efe6d3",
              borderColor: pressed ? "#dcae6a" : "#3a403c",
              transform: shownPhase === "press" ? "scale(0.95)" : "none",
              transition: snap ? "none" : "transform 160ms ease, background-color 200ms ease, color 200ms ease, border-color 200ms ease",
            }}
          >
            {sc.action}
          </div>
        </div>
      ) : (
        <p className="absolute font-mono text-[11px] tracking-[0.12em]" style={{ left: H ? 44 : 16, top: H ? 76 : 72, color: "#c98a7a" }}>
          {c.newTask}
        </p>
      )}

      {/* The track and its ends. */}
      {H ? (
        <>
          <div className="absolute h-px" style={{ left: 36, width: 968, top: GEO.h.BY + GEO.h.BH / 2, background: "#2a3440" }} />
        </>
      ) : (
        <>
          <div className="absolute w-px" style={{ left: GEO.v.CX - 8, top: GEO.v.Y0 - 8, height: 400, background: "#2a3440" }} />
        </>
      )}
      <div
        className="absolute"
        style={
          H
            ? { left: endPos - 2, top: GEO.h.BY - 16, height: GEO.h.BH + 56, width: 0, borderLeft: "1.5px dashed #c98a7a" }
            : { left: GEO.v.CX - 12, top: endPos - 2, width: GEO.v.CW + 20, height: 0, borderTop: "1.5px dashed #c98a7a" }
        }
      />
      <span
        className="absolute whitespace-nowrap font-mono text-[11px] leading-none tracking-[0.06em]"
        style={H ? { right: GEO.h.W - endPos + 8, top: GEO.h.BY + GEO.h.BH + 30, color: "#c98a7a" } : { left: 236, top: endPos - 6, color: "#c98a7a" }}
      >
        {c.end} {hm(SERVICE_END)}
      </span>

      {band(script.gap, c.gap, shownPhase === "shift")}
      {band(script.spare, c.spare, stage === "settle", 500)}

      {/* Tomorrow's train: where what doesn't fit goes. */}
      <p className="absolute font-mono text-[11px] tracking-[0.14em] text-mist" style={{ left: g.TRAY.x, top: g.TRAY.y - 20 }}>
        {c.tray.toUpperCase()}
      </p>
      <div className="absolute rounded-[3px] border border-dashed" style={{ left: g.TRAY.x, top: g.TRAY.y, width: g.TRAY.w, height: g.TRAY.h, borderColor: "#3a443e" }} />

      {/* The stations. */}
      {bars.map((b, i) => (
        <Station key={b.id} layout={layout} bar={b} title={c.titles[b.id]} dur={c.dur(b.min)} now={script.now} snap={snap} delay={i * 60} />
      ))}

      {/* Now. */}
      <div
        className="absolute"
        style={
          H
            ? { left: nowPos - 1, top: GEO.h.BY - 10, width: 2, height: GEO.h.BH + 20, background: "#dcae6a", transition: snap ? "none" : `left 900ms ${EASE}` }
            : { left: GEO.v.CX - 14, top: nowPos - 1, height: 2, width: GEO.v.CW + 20, background: "#dcae6a" }
        }
      />

      {/* The signal-change board flips on. */}
      <div
        className="absolute rounded-[2px] border px-3.5 py-3 font-mono text-[12px] leading-[1.6] tracking-[0.03em]"
        style={{
          left: g.BOARD.x,
          top: g.BOARD.y,
          width: g.BOARD.w,
          background: "#0b0d0f",
          borderColor: "#3b3f3c",
          color: "#e8b872",
          opacity: boardOn ? 1 : 0,
          transform: boardOn ? "perspective(500px) rotateX(0deg)" : "perspective(500px) rotateX(-80deg)",
          transformOrigin: "top",
          transition: snap ? "none" : `transform 520ms ${EASE}, opacity 300ms ease`,
        }}
      >
        <p className="flex items-center gap-2 text-[11px] tracking-[0.18em]">
          <span className={`h-[6px] w-[6px] rounded-[1px] ${boardOn ? s.live : ""}`} style={{ background: "#e8b872" }} />
          {c.signal.toUpperCase()}
        </p>
        <p className="mt-1.5 text-paper">{sc.board[0]}</p>
        <p className="text-paper-dim">{sc.board[1]}</p>
      </div>
    </div>
  );
}

function Station({ layout, bar, title, dur, now, snap, delay }: { layout: Layout; bar: Bar; title: string; dur: string; now: number; snap: boolean; delay: number }) {
  const t = TONE[bar.tone];
  const r = rectOf(layout, bar);
  const H = layout === "h";
  const fill = bar.fill !== undefined && (bar.tone === "active" || bar.tone === "done") ? Math.min(1, (bar.tone === "done" ? bar.min : now) / bar.min) : 0;
  const ms = bar.place === "tray" ? 900 : 1000;
  const size = snap ? "none" : `width ${ms}ms ${EASE} ${delay}ms, height ${ms}ms ${EASE} ${delay}ms, background-color 400ms ease`;
  const compact = !H && r.h < 34;
  return (
    <div
      className="absolute left-0 top-0"
      style={{
        transform: `translate3d(${r.x}px,${r.y}px,0)`,
        opacity: bar.place === "hidden" ? 0 : 1,
        transition: snap ? "none" : `transform ${ms}ms ${EASE} ${delay}ms, opacity 450ms ease ${delay}ms`,
        zIndex: bar.tone === "new" || bar.tone === "over" ? 3 : 2,
      }}
    >
      <div
        className="relative overflow-hidden rounded-[2px]"
        style={{ width: r.w, height: r.h, background: t.bg, color: t.ink, transition: size, boxShadow: "0 6px 14px -10px rgba(0,0,0,0.9)" }}
      >
        <div className={`absolute ${H ? "inset-x-0 top-0 h-[3px]" : "inset-y-0 left-0 w-[3px]"}`} style={{ background: t.edge, transition: "background-color 400ms ease" }} />
        {fill > 0 && (
          <div
            className="absolute inset-0"
            style={{
              background: "#dcae6a44",
              transform: H ? `scaleX(${fill})` : `scaleY(${fill})`,
              transformOrigin: H ? "left" : "top",
              transition: snap ? "none" : `transform 1000ms ${EASE}`,
            }}
          />
        )}
        <div className={`relative flex h-full ${H ? "flex-col justify-center px-[7px] pt-[3px]" : "items-start justify-between gap-2 py-[5px] pl-3 pr-2"}`}>
          <span className={`truncate font-medium leading-tight ${H ? "text-[13.5px]" : "text-[13px]"}`}>{title}</span>
          {!compact && <span className="shrink-0 font-mono text-[11px] leading-tight opacity-70">{dur}</span>}
        </div>
      </div>
      {/* Departure time, riding along with the station (hidden once it leaves the line). */}
      <span
        className="absolute whitespace-nowrap font-mono text-[11px] leading-none"
        style={{
          ...(H ? { left: 1, top: r.h + 9 } : { right: r.w + 14, top: 5 }),
          color: t.label,
          opacity: bar.place === "col" ? 1 : 0,
          transition: snap ? "none" : "opacity 300ms ease, color 400ms ease",
        }}
      >
        {hm(bar.start)}
      </span>
    </div>
  );
}

export function Reroute() {
  const c = useCopy(COPY);
  const md = useSyncExternalStore(
    subscribeMd,
    () => window.matchMedia(mdQuery).matches,
    () => true,
  );
  const layout: Layout = md ? "h" : "v";
  const g = GEO[layout];
  const box = useRef<HTMLDivElement>(null);
  const visible = useInView(box, { threshold: 0.25 });
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / g.W));
    ro.observe(el);
    return () => ro.disconnect();
  }, [g.W]);

  return (
    <section id="how" aria-labelledby="lp-how" className={`${s.section} border-t ${s.rule}`}>
      <div className={s.wrap}>
        <SectionHead id="lp-how" eyebrow={c.eyebrow} tone="lamp" title={c.title} lead={c.lead} />

        <Reveal className="mt-14 lg:mt-20">
          <div className={`${s.panel} px-0 py-0`}>
            <p className="sr-only">{c.summary}</p>
            <div className="mx-auto w-full max-w-[440px] md:max-w-none">
              <div ref={box} className="relative w-full aspect-[360/748] md:aspect-[1040/404]" aria-hidden>
                <div
                  className="absolute left-0 top-0"
                  style={{ width: g.W, height: g.H, transform: `scale(${scale})`, transformOrigin: "0 0", visibility: scale ? "visible" : "hidden" }}
                >
                  <LineDrawing key={layout} layout={layout} c={c} running={visible} />
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-0">
          {c.steps.map((st, i) => (
            <Reveal as="li" key={i} delay={i * 80} className={`md:px-8 ${i === 0 ? "md:pl-0" : `md:border-l ${s.rule}`}`}>
              <Eyebrow tone="mist">{String(i + 1).padStart(2, "0")}</Eyebrow>
              <h3 className="mt-3 text-[1.0625rem] font-medium text-paper">{st.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-mist">{st.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
