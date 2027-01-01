"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { board } from "@/core/journey";
import { addTask, ensureDay, type TaskDraft } from "@/core/ops";
import { createEmptyData } from "@/core/seed";
import { routeOf } from "@/core/sessions";
import { clock, serviceDate } from "@/core/time";
import { PROFILE_DEFAULTS, type FocusLevel, type NocturneData } from "@/core/types";
import { useI18n } from "@/i18n";
import { useFlip, useHydrated } from "@/lib/hooks";

const LEVELS: FocusLevel[] = ["low", "steady", "sharp"];
const TONES = ["#c9986b", "#8fa9c4", "#8fae94", "#a99bc4"];
/** Minutes, importance, difficulty, interest: one heavy, one light, two between. */
const WORK: [number, 1 | 2 | 3 | 4 | 5, 1 | 2 | 3 | 4 | 5, 1 | 2 | 3 | 4 | 5][] = [
  [60, 4, 5, 2],
  [30, 3, 1, 5],
  [45, 4, 4, 2],
  [30, 3, 2, 4],
];

/** The app's own engine lays the same evening for the condition chosen. */
function tonight(titles: readonly string[], focus: FocusLevel) {
  const at = new Date();
  at.setHours(19, 0, 0, 0);
  const day = serviceDate(at);
  let d: NocturneData = {
    ...createEmptyData({ id: "demo", name: "", timezone: "", createdAt: at.toISOString(), preferredCarriage: "rain", autoTunnel: true, ...PROFILE_DEFAULTS, shortStops: true }),
    windows: [{ id: "w", userId: "demo", dayOfWeek: null, specificDate: day, startTime: "19:00", endTime: "22:30", recurring: false, enabled: true, kind: "available" }],
  };
  WORK.forEach(([m, importance, difficulty, interest], k) => {
    const draft: TaskDraft = { title: titles[k], description: "", deadline: day, estimatedMinutes: m, interest, difficulty, importance, splittable: false, minSessionMinutes: m, maxSessionMinutes: m, recurrence: null, lineId: null };
    d = addTask(d, draft, new Date(at.getTime() + k)).data;
  });
  d = board(ensureDay(d, at), { focus, carriage: "rain" }, at).data;
  return routeOf(d.sessions, day).map((s) => {
    const i = d.tasks.findIndex((x) => x.id === s.taskId);
    return { key: i, title: titles[i], tone: TONES[i], at: clock(s.plannedStart), minutes: s.plannedMinutes };
  });
}

/** Choose how tonight feels and the order changes. It shows itself around until it is touched. */
export function ConditionDemo({ tasks, playing, className = "" }: { tasks: readonly string[]; playing: boolean; className?: string }) {
  const { t } = useI18n("ko");
  const ready = useHydrated();
  const [focus, setFocus] = useState<FocusLevel>("steady");
  const [mine, setMine] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (!playing || mine) return;
    let i = 0;
    const order: FocusLevel[] = ["low", "sharp"];
    const next = () => setFocus(order[i++ % 2]);
    const first = setTimeout(next, 1100);
    const id = setInterval(next, 3600);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [playing, mine]);
  const rows = useMemo(() => (ready ? tonight(tasks, focus) : []), [ready, tasks, focus]);
  useFlip(list, rows.map((r) => `${r.key}@${r.at}`).join());

  return (
    <div className={className}>
      <div className="relative grid grid-cols-3 border-b border-rule">
        {LEVELS.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={focus === l}
            onClick={() => {
              setMine(true);
              setFocus(l);
            }}
            className={`h-14 text-[1.25rem] font-light transition-colors duration-500 ${focus === l ? "text-paper" : "text-mist hover:text-paper"}`}
          >
            {t(`common.${l}` as const)}
          </button>
        ))}
        <span className="absolute -bottom-px left-0 h-[2px] w-1/3 px-[8%] transition-transform duration-700 ease-[var(--ease-glide)]" style={{ transform: `translateX(${LEVELS.indexOf(focus) * 100}%)` }} aria-hidden>
          <span className="block h-full rounded-full bg-[#ffe9c2] shadow-[0_0_16px_3px_rgb(255_206_136/0.7)]" />
        </span>
      </div>
      <ol ref={list} className="min-h-[18rem]">
        {rows.map((r) => (
          <li key={r.key} data-flip={String(r.key)} className="grid h-[4.5rem] grid-cols-[4.5rem_3px_minmax(0,1fr)] items-center gap-5 border-b border-rule-soft">
            <span className="figure text-[1.5rem]">{r.at}</span>
            <span className="w-[3px] transition-[height] duration-700" style={{ height: `${14 + r.minutes * 0.65}px`, background: r.tone }} />
            <span className="truncate text-[1.1875rem] font-light">{r.title}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
