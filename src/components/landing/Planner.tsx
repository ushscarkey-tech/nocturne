"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { allocate } from "@/core/allocate";
import { addGoal, parseScope } from "@/core/goal";
import { createEmptyData } from "@/core/seed";
import { addDays, diffDays, serviceDate } from "@/core/time";
import { PROFILE_DEFAULTS, type DateKey } from "@/core/types";
import { buttonClass } from "@/components/ui/Button";
import { useI18n } from "@/i18n";
import { saveGoalDraft } from "@/lib/goal-draft";
import { useHydrated } from "@/lib/hooks";
import type { LandingCopy } from "./copy";

const LINE = "#4fb3e8";
/** Days shown one by one before the rest are counted. */
const SHOWN = 7;

interface Day {
  date: DateKey;
  items: { title: string; minutes: number }[];
}

/** The app's own planner over a made-up timetable: the same hours every evening. */
function plan(scope: string, days: number, hours: number, today: DateKey) {
  const now = new Date(`${today}T12:00:00`);
  const base = createEmptyData({ id: "try", name: "", timezone: "", createdAt: now.toISOString(), preferredCarriage: "rain", autoTunnel: true, ...PROFILE_DEFAULTS });
  const end = 18 * 60 + hours * 60;
  const data = {
    ...base,
    windows: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
      id: `w${d}`,
      userId: "try",
      dayOfWeek: d,
      specificDate: null,
      startTime: "18:00",
      endTime: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`,
      recurring: true,
      enabled: true,
      kind: "available" as const,
    })),
  };
  const items = parseScope(scope, 60);
  const target = addDays(today, days);
  const { data: made } = addGoal(data, { title: "", targetDate: target, items, review: null }, now, today);
  const f = allocate({ tasks: made.tasks, windows: made.windows, sessions: [], now, keepTodayPlan: false });
  const title = new Map(made.tasks.map((t) => [t.id, t.title]));
  const list: Day[] = f.days
    .filter((d) => d.date <= target)
    .map((d) => ({ date: d.date, items: Object.entries(d.allocations).map(([id, minutes]) => ({ title: title.get(id) ?? "", minutes: Math.round(minutes) })) }))
    .filter((d) => d.items.length > 0);
  const short = Math.round(Object.values(f.unscheduled).reduce((a, b) => a + b, 0));
  return { list, short, target, count: items.length };
}

/** The front page's first screen: a working planner, not a picture of one. */
export function Planner({ c }: { c: LandingCopy }) {
  const { fmt, locale } = useI18n("ko");
  const router = useRouter();
  const ready = useHydrated();
  const [typed, setTyped] = useState<string | null>(null);
  const [days, setDays] = useState(12);
  const [hours, setHours] = useState(2);
  const scope = typed ?? c.sampleScope;
  const later = useDeferredValue(scope);
  const today = ready ? serviceDate(new Date()) : "2026-01-05";
  const result = useMemo(() => plan(later, days, hours, today), [later, days, hours, today]);
  const last = result.list[result.list.length - 1];
  const early = last ? diffDays(last.date, result.target) : 0;
  const head = result.list.length > SHOWN + 2 ? result.list.slice(0, SHOWN) : result.list;
  const hidden = result.list.length - head.length;

  function start() {
    saveGoalDraft({ title: typed === null ? c.sampleGoal : "", targetDate: result.target, scope });
    router.push("/welcome");
  }

  return (
    <div className="grid overflow-hidden rounded-2xl bg-night-850 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="p-5 sm:p-8">
        <label className="block">
          <span className="font-semibold">{c.scope}</span>
          <textarea className="field mt-2 min-h-40 resize-none text-[1.0625rem] leading-relaxed" value={scope} onChange={(e) => setTyped(e.target.value)} spellCheck={false} />
        </label>
        <Slider label={c.days} value={days} min={3} max={40} onChange={setDays} text={c.daysValue.replace("{n}", String(days))} />
        <Slider label={c.hours} value={hours} min={0.5} max={5} step={0.5} onChange={setHours} text={fmt.duration(hours * 60)} />
        <button type="button" onClick={start} disabled={result.count === 0} className={buttonClass("primary", "lg", "mt-8 w-full")}>
          {c.keepPlan}
        </button>
        <p className="mt-3 text-center text-[0.9375rem] text-mist">{c.free}</p>
      </div>

      <div className="bg-night-800 p-5 sm:p-8" aria-live="polite" lang={locale}>
        {result.count === 0 ? (
          <p className="text-lg text-paper-dim">{c.resultEmpty}</p>
        ) : (
          <div className={ready ? "" : "invisible"}>
            <p className={`text-[1.75rem] font-extrabold leading-tight tracking-[-0.025em] sm:text-4xl ${result.short > 0 ? "text-signal" : ""}`}>
              {result.short > 0 ? c.resultShort.replace("{min}", fmt.duration(result.short)) : last ? c.resultOk.replace("{date}", fmt.shortDate(last.date)) : ""}
            </p>
            <p className="mt-1.5 text-paper-dim">{result.short > 0 ? c.resultShortNote : c.resultOkNote.replace("{n}", String(early))}</p>
            <ol className="relative mt-7">
              <span className="absolute bottom-6 left-[0.5625rem] top-3 w-1.5 rounded-full" style={{ background: LINE }} aria-hidden />
              {head.map((d) => (
                <li key={d.date} className="relative flex gap-4 pb-3.5">
                  <span className="mt-0.5 h-6 w-6 shrink-0 rounded-full border-[5px] border-night-800 bg-paper" aria-hidden />
                  <span className="w-[5.5rem] shrink-0 text-[0.9375rem] leading-7 text-mist">{fmt.relativeDay(today, d.date)}</span>
                  <span className="min-w-0 flex-1 leading-7">
                    {d.items.map((i, k) => (
                      <span key={k} className="flex justify-between gap-3">
                        <span className="truncate">{i.title}</span>
                        <span className="shrink-0 text-[0.9375rem] tabular text-paper-dim">{fmt.duration(i.minutes)}</span>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
              {hidden > 0 && (
                <li className="relative flex gap-4 pb-3.5">
                  <span className="mt-1.5 h-4 w-6 shrink-0" aria-hidden />
                  <span className="leading-7 text-mist">{c.moreDays.replace("{n}", String(hidden))}</span>
                </li>
              )}
              <li className="relative flex items-center gap-4">
                <span className="h-6 w-6 shrink-0 rounded-[6px] border-[5px] border-night-800 bg-lamp" aria-hidden />
                <span className="w-[5.5rem] shrink-0 text-[0.9375rem] text-mist">{fmt.shortDate(result.target)}</span>
                <span className="font-bold">{c.examDay}</span>
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function Slider({ label, value, text, onChange, ...range }: { label: string; value: number; text: string; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <label className="mt-6 block">
      <span className="flex items-baseline justify-between">
        <span className="font-semibold">{label}</span>
        <span className="text-lg font-bold tabular">{text}</span>
      </span>
      <input type="range" className="rail mt-1" value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={text} {...range} />
    </label>
  );
}
