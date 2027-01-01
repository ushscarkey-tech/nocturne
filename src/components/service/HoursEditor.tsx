"use client";

import { useState } from "react";
import { MIN_USEFUL_MINUTES, windowInterval } from "@/core/availability";
import { DAY_START_MINUTES, isHM } from "@/core/time";
import { Icon } from "@/components/ui/Icon";
import { useI18n } from "@/i18n";

export interface Hours {
  id: number;
  start: string;
  end: string;
  days: number[];
}

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const LATEST = 1440 + DAY_START_MINUTES;
const STEP = 10;
const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Study hours, set by hand: drag either end or the whole stretch, or type the times, and pick the days. */
export function HoursEditor({ value, onChange }: { value: Hours[]; onChange: (next: Hours[]) => void }) {
  const { t } = useI18n();
  const set = (id: number, patch: Partial<Hours>) => onChange(value.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  const add = () => onChange([...value, { id: Math.max(0, ...value.map((h) => h.id)) + 1, start: "14:00", end: "17:00", days: [6, 0] }]);
  return (
    <div>
      <ul>
        {value.map((h) => (
          <Row key={h.id} hours={h} onSet={(patch) => set(h.id, patch)} onRemove={value.length > 1 ? () => onChange(value.filter((x) => x.id !== h.id)) : undefined} />
        ))}
      </ul>
      <button type="button" onClick={add} className="mt-2 inline-flex min-h-12 items-center gap-2 text-[1.0625rem] text-paper-dim transition-colors hover:text-lamp">
        <Icon name="plus" size={18} /> {t("service.addWindow")}
      </button>
    </div>
  );
}

function Row({ hours, onSet, onRemove }: { hours: Hours; onSet: (patch: Partial<Hours>) => void; onRemove?: () => void }) {
  const { t, fmt } = useI18n();
  const { start, end, days } = hours;
  const time = (label: string, v: string, key: "start" | "end") => (
    <input
      type="time"
      aria-label={label}
      value={v}
      step={300}
      onChange={(e) => onSet({ [key]: e.target.value })}
      className="figure relative h-12 min-w-0 cursor-pointer rounded-[3px] bg-transparent text-[1.75rem] font-light text-paper outline-none hover:text-lamp focus-visible:text-lamp [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:opacity-0 pointer-fine:[&::-webkit-calendar-picker-indicator]:hidden"
    />
  );
  return (
    <li className="animate-[deal_500ms_var(--ease-glide)_both] border-b border-rule-soft py-5">
      <div className="flex items-center gap-3">
        {time(t("service.from"), start, "start")}
        <span className="h-px w-5 shrink-0 bg-lamp" aria-hidden />
        {time(t("service.until"), end, "end")}
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={t("common.delete")} className="-mr-3 ml-auto grid size-11 shrink-0 place-items-center text-mist hover:text-paper">
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
      <Stretch start={start} end={end} onSet={onSet} />
      <div className="mt-3 flex gap-1.5" role="group" aria-label={t("service.daysLabel")}>
        {WEEK.map((d) => {
          const on = days.includes(d);
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              onClick={() => onSet({ days: on ? days.filter((x) => x !== d) : [...days, d] })}
              className={`h-11 min-w-0 flex-1 rounded-[3px] border text-[0.9375rem] transition-colors ${on ? "border-lamp text-paper" : "border-rule-soft text-mist hover:text-paper"}`}
            >
              {fmt.weekdayOf(d).slice(0, 2)}
            </button>
          );
        })}
      </div>
    </li>
  );
}

/** The stretch on a line from six in the morning (or earlier, if set so) to four at night. */
function Stretch({ start, end, onSet }: { start: string; end: string; onSet: (patch: Partial<Hours>) => void }) {
  const { t } = useI18n();
  const [grab, setGrab] = useState<{ x: number; a: number; b: number; w: number } | null>(null);
  if (!isHM(start) || !isHM(end)) return <div className="h-[4.25rem]" />;
  const { start: a, end: b } = windowInterval({ startTime: start, endTime: end });
  const from = a < 360 ? DAY_START_MINUTES : 360;
  const pc = (m: number) => `${((Math.min(LATEST, m) - from) / (LATEST - from)) * 100}%`;

  const move = (part: "start" | "end" | "all", a0: number, b0: number, by: number) => {
    const snap = (m: number) => Math.round(m / STEP) * STEP;
    if (part === "start") onSet({ start: hm(Math.max(from, Math.min(b0 - MIN_USEFUL_MINUTES, snap(a0 + by)))) });
    else if (part === "end") onSet({ end: hm(Math.min(LATEST, Math.max(a0 + MIN_USEFUL_MINUTES, snap(b0 + by)))) });
    else {
      const to = Math.max(from, Math.min(LATEST - (b0 - a0), snap(a0 + by)));
      onSet({ start: hm(to), end: hm(to + b0 - a0) });
    }
  };
  const drag = (part: "start" | "end" | "all") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setGrab({ x: e.clientX, a, b, w: e.currentTarget.parentElement!.clientWidth });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (grab) move(part, grab.a, grab.b, ((e.clientX - grab.x) / grab.w) * (LATEST - from));
    },
    onPointerUp: () => setGrab(null),
    onPointerCancel: () => setGrab(null),
  });
  const handle = (part: "start" | "end") => (
    <span
      role="slider"
      tabIndex={0}
      aria-label={t(part === "start" ? "service.from" : "service.until")}
      aria-valuemin={from}
      aria-valuemax={LATEST}
      aria-valuenow={part === "start" ? a : b}
      aria-valuetext={part === "start" ? start : end}
      {...drag(part)}
      onKeyDown={(e) => {
        const by = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP }[e.key];
        if (!by) return;
        e.preventDefault();
        move(part, a, b, by);
      }}
      className={`group absolute inset-y-0 z-10 grid w-11 outline-none cursor-ew-resize touch-none place-items-center ${part === "start" ? "-translate-x-[70%]" : "-translate-x-[30%]"}`}
      style={{ left: pc(part === "start" ? a : b) }}
    >
      <span className={`block h-8 w-[3px] rounded-full transition-[height] duration-200 group-active:h-11 group-focus-visible:h-11 bg-[#fff0d2] shadow-[0_0_12px_2px_rgb(255_206_136/0.7)] ${part === "start" ? "translate-x-[8.8px]" : "-translate-x-[8.8px]"}`} />
    </span>
  );
  return (
    <div className="mt-1 select-none">
      <div className="relative h-11">
        <span className="absolute inset-x-0 top-1/2 h-px bg-rule-soft" aria-hidden />
        <span
          {...drag("all")}
          className="absolute inset-y-2.5 cursor-grab touch-none rounded-[5px] bg-[radial-gradient(70%_120%_at_50%_110%,#ffdf9f,#d99a4e_52%,#8a5a30)] shadow-[0_0_18px_-2px_rgb(255_200_120/0.5)] active:cursor-grabbing"
          style={{ left: pc(a), width: `calc(${pc(b)} - ${pc(a)})` }}
          aria-hidden
        />
        {handle("start")}
        {handle("end")}
      </div>
      <div className="relative h-6" aria-hidden>
        {[540, 720, 900, 1080, 1260, 1440].map((m) => (
          <span key={m} className="figure absolute -translate-x-1/2 text-[0.875rem] text-mist" style={{ left: pc(m) }}>
            {(m / 60) % 24}
          </span>
        ))}
      </div>
    </div>
  );
}
