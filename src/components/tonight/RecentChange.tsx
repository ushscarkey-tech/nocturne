"use client";

import type { Forecast } from "@/core/allocate";
import { diffRoutes, type RouteDiff } from "@/core/routeDiff";
import { routeOf } from "@/core/sessions";
import { clock, serviceDate } from "@/core/time";
import type { DateKey, Message, NocturneData } from "@/core/types";
import { useI18n } from "@/i18n";
import { useStore } from "@/state/store";

/** How long a route change stays marked on the board. */
const RECENT_MS = 30 * 60_000;

/** The route change still worth pointing out on tonight's board, if any. */
function useRecentChange(data: NocturneData, now: Date): { diff: RouteDiff; at: string; lines: string[]; messages?: Message[] } | null {
  const memo = useStore((s) => s.routeMemo);
  const today = serviceDate(now);
  if (!memo || memo.date !== today || now.getTime() - Date.parse(memo.at) > RECENT_MS) return null;
  const diff = diffRoutes(memo.before, routeOf(data.sessions, today), memo.at);
  return diff.changed ? { diff, at: memo.at, lines: memo.lines, messages: memo.messages } : null;
}

/** First later day the forecast puts this task on: the train its work transfers to. */
function transferDay(forecast: Forecast, taskId: string, today: DateKey): DateKey | null {
  return forecast.days.find((d) => d.date > today && (d.allocations[taskId] ?? 0) > 0)?.date ?? null;
}

/** In the route sheet: why the route changed, then what each station did. */
export function RecentChangeDetail({ data, now, forecast }: { data: NocturneData; now: Date; forecast: Forecast }) {
  const { t, tm, fmt } = useI18n();
  const recent = useRecentChange(data, now);
  if (!recent) return null;
  const today = serviceDate(now);
  const route = routeOf(data.sessions, today);
  const title = (id: string) => data.tasks.find((x) => x.id === id)?.title ?? "—";
  const moved = route.filter((s) => recent.diff.marks[s.id] && recent.diff.marks[s.id].kind !== "same");
  const reasons = recent.messages ? recent.messages.map(tm) : recent.lines;
  return (
    <section className="mb-7 border-y border-lamp/50 py-4" aria-label={t("scene.recentChange")}>
      <p className="flex items-center justify-between text-[0.9375rem] text-lamp">
        <span>{t("scene.recentChange")}</span>
        <span className="figure text-[1.125rem]">{clock(recent.at)}</span>
      </p>
      <div className="mt-2 space-y-0.5 text-paper-dim">
        {reasons.slice(0, 2).map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
      {(moved.length > 0 || recent.diff.transfers.length > 0) && (
        <ul className="mt-3 space-y-1.5 border-t border-rule-soft pt-3 text-[0.9375rem]">
          {moved.map((s) => {
            const m = recent.diff.marks[s.id];
            const at = clock(s.plannedStart);
            const text =
              m.kind === "earlier"
                ? t("scene.changeEarlier", { at, min: fmt.duration(m.min) })
                : m.kind === "later"
                  ? t("scene.changeLater", { at, min: fmt.duration(m.min) })
                  : m.kind === "new"
                    ? t("scene.changeNew", { at })
                    : t("scene.changeTransfer", { station: fmt.station(s.stationName), at });
            return (
              <li key={s.id} className="flex gap-3">
                <span className={`mt-[0.7rem] h-px w-3 shrink-0 ${m.kind === "later" ? "bg-signal" : "bg-lamp"}`} aria-hidden />
                <span className="min-w-0">
                  <span className="text-paper">{title(s.taskId)}</span> <span className="text-mist">{text}</span>
                </span>
              </li>
            );
          })}
          {recent.diff.transfers.map((x) => {
            const day = transferDay(forecast, x.taskId, today);
            return (
              <li key={x.taskId} className="flex items-center gap-3 text-lamp">
                <span className="h-px w-3 shrink-0 bg-lamp" aria-hidden />
                <span className="min-w-0">
                  {t("scene.transferOut", { task: title(x.taskId), min: fmt.duration(x.minutes), day: day ? fmt.relativeDay(today, day) : t("scene.anotherDay") })}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
