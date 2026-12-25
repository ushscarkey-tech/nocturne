"use client";

import { useMemo, useRef, useState } from "react";
import { board, lowFocus, needMoreTime } from "@/core/journey";
import { addTask, ensureDay, type TaskDraft } from "@/core/ops";
import { diffRoutes, type RouteDiff } from "@/core/routeDiff";
import { createEmptyData } from "@/core/seed";
import { routeOf } from "@/core/sessions";
import { clock, serviceDate } from "@/core/time";
import { PROFILE_DEFAULTS, type NocturneData, type RouteChange } from "@/core/types";
import { useI18n } from "@/i18n";
import { useFlip, useHydrated } from "@/lib/hooks";
import type { LandingCopy } from "./copy";

type Event = "none" | "more" | "low" | "urgent";
const COLORS = ["#4fb3e8", "#f58a4b", "#7ccf6a", "#b79bf2", "#f0635f"];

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
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
      <div>
        <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-[2.75rem]">{c.nightTitle}</h2>
        <p className="mt-4 text-lg leading-relaxed text-paper-dim">{c.nightLead}</p>
        <p className="mt-8 font-semibold">{c.nightAsk}</p>
        <div className="mt-3 grid gap-2">
          {choices.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={event === x.id}
              onClick={() => setEvent(event === x.id ? "none" : x.id)}
              className={`min-h-14 rounded-xl px-5 text-left text-[1.0625rem] font-semibold transition-colors ${event === x.id ? "bg-paper text-night-950" : "bg-night-700 hover:bg-rule"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setEvent("none")} className={`mt-2 min-h-11 text-[0.9375rem] text-mist hover:text-paper ${event === "none" ? "invisible" : ""}`}>
          {c.nightReset}
        </button>
      </div>

      <div className={`min-h-[25rem] rounded-2xl bg-night-850 p-5 sm:p-8 ${ready ? "" : "invisible"}`}>
        <p className="min-h-14 text-lg font-bold leading-snug" aria-live="polite">
          {change ? (change.messages ?? []).slice(0, 2).map((m, i) => (
            <span key={i} className={i ? "block text-[0.9375rem] font-normal text-paper-dim" : "block"}>
              {tm(m)}
            </span>
          )) : t("scene.routeSheet")}
        </p>
        <ol ref={list} className="relative mt-4">
          {rows.map(({ s, title, color }, i) => {
            const mark = diff?.marks[s.id];
            const running = s.status === "active";
            const done = s.status === "partial" || s.status === "done";
            return (
              <li key={s.id} data-flip={s.taskId + (done ? "-done" : "")} className="relative grid grid-cols-[3.25rem_1.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2">
                {i < rows.length - 1 && <span className="absolute -bottom-4 left-[4.625rem] top-6 w-1.5 -translate-x-1/2 rounded-full bg-night-700" aria-hidden />}
                <span className="tabular text-paper-dim">{clock(s.plannedStart)}</span>
                <span className="relative h-6 w-6 rounded-full border-[5px] border-night-850" style={{ background: done ? "var(--color-haze)" : color }} aria-hidden />
                <span className={`truncate font-semibold ${done ? "text-mist" : ""}`}>{title}</span>
                <span className="text-right text-[0.9375rem] tabular">
                  {running ? (
                    <span className="font-semibold text-lamp">{c.nightNow}</span>
                  ) : rows.slice(0, i).some((r) => r.s.taskId === s.taskId) ? (
                    <span className="text-paper-dim">{t("scene.status.transfer")}</span>
                  ) : mark?.kind === "later" ? (
                    <span className="text-signal">{t("scene.status.later", { min: mark.min })}</span>
                  ) : mark?.kind === "earlier" ? (
                    <span className="text-moss-light">{t("scene.status.earlier")}</span>
                  ) : mark?.kind === "new" ? (
                    <span className="font-semibold text-lamp">{t("scene.status.new")}</span>
                  ) : (
                    <span className="text-mist">{fmt.duration(done ? s.completedMinutes : s.plannedMinutes)}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        {moved.length > 0 && (
          <div className="mt-5 border-t border-rule-soft pt-4">
            <p className="text-[0.9375rem] text-mist">{c.nightTomorrow}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {moved.map((m) => (
                <li key={m.taskId} className="flex items-center gap-2 rounded-lg bg-night-700 px-3 py-2 text-[0.9375rem]">
                  <span className="h-1.5 w-4 rounded-full" style={{ background: m.color }} aria-hidden />
                  {m.title}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
