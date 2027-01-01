"use client";

import type { GoalStatus } from "@/core/goal";
import type { Line, Task } from "@/core/types";
import { Flap } from "@/components/rail/Flap";
import { useI18n } from "@/i18n";

/** Tasks of a goal, in the order they are due and were written. */
export function lineTasks(line: Line, tasks: Task[]): Task[] {
  return tasks
    .filter((t) => t.lineId === line.id && t.status !== "archived")
    .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || a.createdAt.localeCompare(b.createdAt));
}

/**
 * The goal as one line: the way travelled in its colour, a mark for each
 * task (up to a couple of dozen), and the light of the train where you are.
 */
export function GoalTrack({ tasks, status, color }: { tasks: Task[]; status: GoalStatus; color: string }) {
  const { t } = useI18n();
  const stops = tasks.filter((x) => !x.recurrence);
  const ordered = [...stops.filter((x) => x.status === "done"), ...stops.filter((x) => x.status !== "done")];
  const marks = ordered.length <= 24 ? ordered : [];
  const at = status.fraction * 100;
  return (
    <div className="relative h-4" role="progressbar" aria-label={t("lines.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(at)}>
      <span className="absolute inset-x-0 top-1/2 h-px bg-rule-soft" />
      <span className="absolute left-0 top-1/2 h-px origin-left animate-[rule-in_1400ms_var(--ease-glide)_both]" style={{ width: `${at}%`, background: color }} />
      {marks.map((x, i) => (
        <span
          key={x.id}
          className="absolute top-1/2 h-[9px] w-px -translate-y-1/2"
          style={{ left: `${((i + 1) / marks.length) * 100}%`, background: x.status === "done" ? color : "var(--color-haze)" }}
        />
      ))}
      <span
        className="absolute top-1/2 h-[3px] w-6 -translate-y-1/2 animate-[pull-in_1400ms_var(--ease-glide)_both] rounded-full bg-[#ffe9c2] shadow-[0_0_14px_2px_rgb(255_206_136/0.55)]"
        style={{ left: `calc(${at}% - ${(at / 100) * 24}px)` }}
        aria-hidden
      />
    </div>
  );
}

/** "D-12", "D-DAY", "+3". */
export function DaysLeft({ status, className = "" }: { status: GoalStatus; className?: string }) {
  const { t } = useI18n();
  if (status.daysLeft === null) return null;
  const n = status.daysLeft;
  return <span className={`shrink-0 ${className}`}><Flap text={n > 0 ? `D-${n}` : n === 0 ? "D-DAY" : `+${-n}`} label={n > 0 ? t("goal.dday", { n }) : n === 0 ? t("goal.day0") : t("goal.past", { n: -n })} /></span>;
}

/** Where the goal stands, in a few words. */
export function GoalVerdict({ status, className = "" }: { status: GoalStatus; className?: string }) {
  const { t, fmt } = useI18n();
  const date = status.finishes ? fmt.shortDate(status.finishes) : "";
  const text =
    status.waiting > 0 && status.left === 0 && status.state !== "done"
      ? t("goal.isWaiting", { n: status.waiting })
      : {
          done: t("goal.isDone"),
          "on-track": date ? t("goal.isOnTrack", { date }) : t("goal.left", { min: status.left }),
          short: t("goal.isShort", { min: status.short }),
          past: t("goal.isPast", { min: status.left }),
          open: t("goal.isOpen", { min: status.left }),
          empty: t("goal.isEmpty"),
        }[status.state];
  const warn = status.state === "short" || status.state === "past";
  return <span className={`${warn ? "text-signal" : ""} ${className}`}>{text}</span>;
}
