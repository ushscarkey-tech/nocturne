"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { allocate } from "@/core/allocate";
import { addGoal, parseScope } from "@/core/goal";
import { createEmptyData } from "@/core/seed";
import { addDays, diffDays, serviceDate } from "@/core/time";
import { PROFILE_DEFAULTS, type DateKey } from "@/core/types";
import { buttonClass } from "@/components/ui/Button";
import { useI18n } from "@/i18n";
import { saveGoalDraft } from "@/lib/goal-draft";
import { useHydrated, usePrefersReducedMotion } from "@/lib/hooks";
import { useSeen } from "@/lib/scroll";
import type { LandingCopy } from "./copy";

/** Days shown one by one before the rest are counted. */
const SHOWN = 5;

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

/** A working planner, not a picture of one. */
export function Planner({ c }: { c: LandingCopy }) {
  const { fmt, locale } = useI18n("ko");
  const router = useRouter();
  const ready = useHydrated();
  const [typed, setTyped] = useState<string | null>(null);
  const [days, setDays] = useState(12);
  const [hours, setHours] = useState(2);
  // Until it is touched, the sample types itself in as it comes into view and the plan grows with it.
  const [box, seen] = useSeen<HTMLDivElement>();
  const still = usePrefersReducedMotion();
  const [n, setN] = useState(0);
  const all = c.sampleScope.length;
  useEffect(() => {
    if (!seen) return;
    const id = setInterval(() => setN((x) => (x < all ? x + 1 : x)), 55);
    return () => clearInterval(id);
  }, [seen, all]);
  const scope = typed ?? (still ? c.sampleScope : c.sampleScope.slice(0, n));
  const later = useDeferredValue(scope);
  const today = ready ? serviceDate(new Date()) : "2026-01-05";
  const result = useMemo(() => plan(later, days, hours, today), [later, days, hours, today]);
  const last = result.list[result.list.length - 1];
  const early = last ? diffDays(last.date, result.target) : 0;
  const head = result.list.length > SHOWN + 2 ? result.list.slice(0, SHOWN) : result.list;
  const hidden = result.list.length - head.length;

  function start() {
    saveGoalDraft({ title: typed === null ? c.sampleGoal : "", targetDate: result.target, scope: typed ?? c.sampleScope });
    router.push("/welcome");
  }

  return (
    <div ref={box} className="grid min-h-[60rem] content-start gap-14 lg:min-h-[44rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-24">
      <div>
        <label className="block">
          <span className="text-[0.9375rem] text-mist">{c.scope}</span>
          <textarea className="field mt-2 min-h-36 resize-none text-[1.125rem] leading-relaxed" value={scope} onFocus={() => typed === null && setTyped(c.sampleScope)} onChange={(e) => setTyped(e.target.value)} spellCheck={false} />
        </label>
        <Slider label={c.days} value={days} min={3} max={40} onChange={setDays} text={c.daysValue.replace("{n}", String(days))} />
        <Slider label={c.hours} value={hours} min={0.5} max={5} step={0.5} onChange={setHours} text={fmt.duration(hours * 60)} />
      </div>

      <div className={ready ? "" : "invisible"} aria-live="polite" lang={locale}>
        {result.count > 0 && (
          <>
            <p className={`text-[clamp(2.25rem,5vw,3.75rem)] font-extralight leading-none tracking-[-0.02em] ${result.short > 0 ? "text-signal" : "text-lamp"}`}>
              {result.short > 0 ? c.short.replace("{min}", fmt.duration(result.short)) : last ? c.arrives.replace("{date}", fmt.shortDate(last.date)) : ""}
            </p>
            {result.short === 0 && <p className="mt-3 text-paper-dim">{early > 0 ? c.early.replace("{n}", String(early)) : c.sameDay}</p>}
            <ol className="relative mt-10">
              <span className="absolute bottom-7 left-[4px] top-7 w-px bg-lamp/60" aria-hidden />
              {head.map((d) => (
                <li key={d.date} className="relative grid animate-[deal_600ms_var(--ease-glide)_both] grid-cols-[9px_5rem_minmax(0,1fr)] gap-x-4 border-b border-rule-soft py-3.5">
                  <span className="mt-2 size-[9px] rounded-full border border-lamp bg-night-950" aria-hidden />
                  <span className="truncate text-mist">{fmt.relativeDay(today, d.date)}</span>
                  <span>
                    {d.items.map((i, k) => (
                      <span key={k} className="flex justify-between gap-3">
                        <span className="truncate">{i.title}</span>
                        <span className="figure shrink-0 text-[1.125rem]">{`${Math.floor(i.minutes / 60)}:${String(i.minutes % 60).padStart(2, "0")}`}</span>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
              {hidden > 0 && <li className="border-b border-rule-soft py-3.5 pl-[25px] text-mist">{c.more.replace("{n}", String(hidden))}</li>}
              <li className="relative grid grid-cols-[9px_5rem_minmax(0,1fr)] items-center gap-x-4 py-4">
                <span className="h-px w-[9px] bg-[#ffe9c2] shadow-[0_0_12px_2px_rgb(255_206_136/0.7)]" aria-hidden />
                <span className="text-mist">{fmt.shortDate(result.target)}</span>
                <span>{c.exam}</span>
              </li>
            </ol>
          </>
        )}
        <button type="button" onClick={start} disabled={typed !== null && result.count === 0} className={buttonClass("primary", "lg", "mt-8")}>
          {c.keep}
        </button>
      </div>
    </div>
  );
}

function Slider({ label, value, text, onChange, ...range }: { label: string; value: number; text: string; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <label className="mt-9 block">
      <span className="flex items-baseline justify-between">
        <span className="text-[0.9375rem] text-mist">{label}</span>
        <span className="text-[1.5rem] font-light">{text}</span>
      </span>
      <input type="range" className="rail mt-1" value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={text} {...range} />
    </label>
  );
}
