"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { board, lowFocus, needMoreTime } from "@/core/journey";
import { addTask, ensureDay, type TaskDraft } from "@/core/ops";
import { diffRoutes, type RouteDiff } from "@/core/routeDiff";
import { createEmptyData } from "@/core/seed";
import { routeOf } from "@/core/sessions";
import { clock, serviceDate } from "@/core/time";
import { PROFILE_DEFAULTS, type NocturneData, type RouteChange } from "@/core/types";
import { useI18n } from "@/i18n";
import { useFlip, useHydrated } from "@/lib/hooks";
import { useSeen } from "@/lib/scroll";
import type { LandingCopy } from "./copy";

type Event = "none" | "more" | "low" | "urgent";
const COLORS = ["#8fa9c4", "#c9986b", "#8fae94", "#a99bc4", "#d8b988"];

/** An evening from 19:00 to 22:30 on the app's own engine, ridden to 19:40. */
function evening(titles: readonly string[], at: Date): NocturneData {
  const day = serviceDate(at);
  let d: NocturneData = {
    ...createEmptyData({ id: "demo", name: "", timezone: "", createdAt: at.toISOString(), preferredCarriage: "rain", autoTunnel: true, ...PROFILE_DEFAULTS, shortStops: true }),
    windows: [{ id: "w", userId: "demo", dayOfWeek: null, specificDate: day, startTime: "19:00", endTime: "22:20", recurring: false, enabled: true, kind: "available" }],
  };
  const draft = (title: string, minutes: number, importance: 2 | 3 | 4 | 5, difficulty: 2 | 3 | 4): TaskDraft => ({
    title, description: "", deadline: day, estimatedMinutes: minutes, interest: 3, difficulty, importance, splittable: false, minSessionMinutes: minutes, maxSessionMinutes: minutes, recurrence: null, lineId: null,
  });
  const work: [number, 2 | 3 | 4 | 5, 2 | 3 | 4][] = [[55, 5, 4], [40, 4, 3], [35, 3, 3], [25, 2, 2]];
  work.forEach(([m, i, f], k) => {
    d = addTask(d, draft(titles[k], m, i, f), new Date(at.getTime() + k)).data;
  });
  return board(ensureDay(d, at), { focus: "steady", carriage: "rain" }, at).data;
}

/** "Something happened": press what, and the real engine lays the rest of the night again. */
export function Night({ c }: { c: LandingCopy }) {
  const { t, tm, fmt } = useI18n("ko");
  const ready = useHydrated();
  const [event, setEvent] = useState<Event>("none");
  const list = useRef<HTMLOListElement>(null);
  // The first slip happens by itself, so there is something to see before anything is pressed.
  const [box, seen] = useSeen<HTMLDivElement>();
  const touched = useRef(false);
  useEffect(() => {
    if (!seen) return;
    const id = setTimeout(() => !touched.current && setEvent("more"), 1500);
    return () => clearTimeout(id);
  }, [seen]);

  const { rows, diff, change, moved } = useMemo(() => {
    const start = new Date();
    start.setHours(19, 0, 0, 0);
    const now = new Date(start.getTime() + 40 * 60_000);
    const day = serviceDate(start);
    const before = evening(c.nightTasks, start);
    const planned = routeOf(before.sessions, day);
    let after = before;
    let change: RouteChange | null = null;
    if (event === "more") ({ data: after, change } = needMoreTime(before, now, 20));
    if (event === "low") ({ data: after, change } = lowFocus(before, now));
    if (event === "urgent")
      ({ data: after, change } = addTask(
        before,
        { title: c.nightUrgent, description: "", deadline: day, estimatedMinutes: 45, interest: 3, difficulty: 3, importance: 5, splittable: false, minSessionMinutes: 45, maxSessionMinutes: 45, recurrence: null, lineId: null },
        now,
      ));
    const route = routeOf(after.sessions, day);
    const diff: RouteDiff | null = event === "none" ? null : diffRoutes(planned, route, now.toISOString());
    const title = (id: string) => after.tasks.find((x) => x.id === id)?.title ?? "";
    const color = (id: string) => COLORS[Math.max(0, after.tasks.findIndex((x) => x.id === id)) % COLORS.length];
    return {
      rows: route.map((s) => ({ s, title: title(s.taskId), color: color(s.taskId) })),
      diff,
      change,
      moved: (diff?.transfers ?? []).map((x) => ({ ...x, title: title(x.taskId), color: color(x.taskId) })),
    };
  }, [event, c]);
  useFlip(list, rows.map((r) => `${r.s.taskId}@${r.s.plannedStart}`).join());

  const choices: { id: Event; label: string }[] = [
    { id: "more", label: c.eventMore },
    { id: "low", label: c.eventLow },
    { id: "urgent", label: c.eventUrgent },
  ];

  return (
    <div ref={box} className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-24">
      <div>
        <div className="border-t border-rule" role="group">
          {choices.map((x) => {
            const on = event === x.id;
            return (
              <button
                key={x.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  touched.current = true;
                  setEvent(on ? "none" : x.id);
                }}
                className={`group flex min-h-[4.25rem] w-full items-center justify-between border-b border-rule-soft text-left text-[1.25rem] font-light transition-colors ${on ? "text-lamp" : "text-paper-dim hover:text-paper"}`}
              >
                {x.label}
                <span className={`h-px transition-[width,background-color,box-shadow] duration-500 ${on ? "w-14 bg-[#ffe9c2] shadow-[0_0_12px_2px_rgb(255_206_136/0.7)]" : "w-5 bg-haze group-hover:w-9"}`} aria-hidden />
              </button>
            );
          })}
        </div>
      </div>

      <div className={`min-h-[30rem] lg:pt-4 ${ready ? "" : "invisible"}`}>
        <p className="min-h-[3.25rem] text-paper-dim" aria-live="polite">
          {change && (change.messages ?? []).slice(0, 2).map((m, i) => (
            <span key={i} className="block animate-[deal_500ms_var(--ease-glide)_both]">
              {tm(m)}
            </span>
          ))}
        </p>
        <ol ref={list} className="relative mt-3 border-t border-rule">
          {(ready ? rows : []).map(({ s, title, color }, i) => {
            const mark = diff?.marks[s.id];
            const running = s.status === "active";
            const done = s.status === "partial" || s.status === "done";
            return (
              <li key={s.id} data-flip={s.taskId + (done ? "-done" : "")} className="grid min-h-16 grid-cols-[4.5rem_9px_minmax(0,1fr)_auto] items-center gap-4 border-b border-rule-soft">
                <span className={`figure text-[1.375rem] ${done ? "text-haze" : ""}`}>{clock(s.plannedStart)}</span>
                <span className="size-[9px] rounded-full" style={running ? { background: "#ffe9c2", boxShadow: "0 0 12px 2px rgb(255 206 136 / .7)" } : { border: `1px solid ${done ? "var(--color-haze)" : color}` }} aria-hidden />
                <span className={`truncate text-[1.0625rem] ${done ? "text-haze" : ""}`}>{title}</span>
                <span className="text-right text-[0.9375rem]">
                  {rows.slice(0, i).some((r) => r.s.taskId === s.taskId) ? (
                    <span className="text-mist">{t("scene.status.transfer")}</span>
                  ) : mark?.kind === "later" ? (
                    <span className="text-signal">{t("scene.status.later", { min: mark.min })}</span>
                  ) : mark?.kind === "earlier" ? (
                    <span className="text-lamp">{t("scene.status.earlier")}</span>
                  ) : mark?.kind === "new" ? (
                    <span className="text-lamp">{t("scene.status.new")}</span>
                  ) : (
                    <span className="text-mist">{fmt.duration(done ? s.completedMinutes : s.plannedMinutes)}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        {moved.length > 0 && (
          <p className="mt-5 flex gap-4 text-mist">
            <span>{c.nightMoved}</span>
            <span className="text-paper-dim">{moved.map((m) => m.title).join(", ")}</span>
          </p>
        )}
      </div>
    </div>
  );
}
