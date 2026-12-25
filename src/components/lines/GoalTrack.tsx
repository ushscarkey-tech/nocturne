"use client";

import type { GoalStatus } from "@/core/goal";
import type { Line, Task } from "@/core/types";
import { useI18n } from "@/i18n";

/** Tasks of a goal, in the order they are due and were written. */
export function lineTasks(line: Line, tasks: Task[]): Task[] {
  return tasks
    .filter((t) => t.lineId === line.id && t.status !== "archived")
    .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || a.createdAt.localeCompare(b.createdAt));
}

/**
 * The goal as one metro line, left to right: the stretch already travelled in
 * its colour, a stop per task (up to a dozen), the terminal at the end.
 */
export function GoalTrack({ tasks, status, color }: { tasks: Task[]; status: GoalStatus; color: string }) {
  const { t } = useI18n();
  const stops = tasks.filter((x) => !x.recurrence);
  const done = [...stops.filter((x) => x.status === "done"), ...stops.filter((x) => x.status !== "done")];
  const dots = done.length <= 12 ? done : [];
  return (
    <div
      className="relative h-4"
      role="progressbar"
      aria-label={t("lines.progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(status.fraction * 100)}
    >
      <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-night-700" />
      <span className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" style={{ width: `${status.fraction * 100}%`, background: color }} />
      {dots.map((x, i) => {
        const on = x.status === "done";
        return (
          <span
            key={x.id}
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px]"
            style={{ left: `${((i + 0.5) / (dots.length + 0.25)) * 100}%`, borderColor: on ? color : "var(--color-haze)", background: on ? color : "var(--color-night-900)" }}
          />
        );
      })}
      <span className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 rounded-[4px]" style={{ background: status.state === "done" ? color : "var(--color-paper)" }} />
    </div>
  );
}

/** "D-12", "D-DAY", "3일 지남". */
export function DaysLeft({ status, className = "" }: { status: GoalStatus; className?: string }) {
  const { t } = useI18n();
  if (status.daysLeft === null) return null;
  const n = status.daysLeft;
  return <span className={`tabular whitespace-nowrap ${className}`}>{n > 0 ? t("goal.dday", { n }) : n === 0 ? t("goal.day0") : t("goal.past", { n: -n })}</span>;
}

/** One sentence on where the goal stands. */
export function GoalVerdict({ status, className = "" }: { status: GoalStatus; className?: string }) {
  const { t, fmt } = useI18n();
  const date = status.finishes ? fmt.shortDate(status.finishes) : "";
  const text = {
    done: t("goal.isDone"),
    "on-track": date ? t("goal.isOnTrack", { date }) : t("goal.left", { min: status.left }),
    short: t("goal.isShort", { min: status.short }),
    past: t("goal.isPast", { min: status.left }),
    open: t("goal.isOpen", { min: status.left }),
    empty: t("goal.isEmpty"),
  }[status.state];
  const warn = status.state === "short" || status.state === "past";
  return <span className={`${warn ? "font-medium text-signal" : "text-paper-dim"} ${className}`}>{text}</span>;
}
