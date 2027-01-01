/**
 * "If I ride the route, do I make it?" — the forecast answered per task:
 * the day each task is finished, against its deadline, plus the arithmetic
 * behind it (needed vs available study time).
 */
import { isOverdue, scheduleFor, worstConflict, type Forecast } from "./allocate";
import { diffDays } from "./time";
import type { DateKey, Task } from "./types";

export interface Arrival {
  task: Task;
  /** Planned minutes per day, from today on. */
  plan: { date: DateKey; minutes: number }[];
  /** Day the task is finished; null when the plan does not finish it. */
  arrives: DateKey | null;
  /** Minutes that could not be placed before the deadline. */
  short: number;
  /** Minutes no day has taken yet (Someday work only uses spare time in the coming week). */
  unplanned: number;
  /** Days between arrival and deadline (0 = on the deadline day); null without a deadline still ahead. */
  slackDays: number | null;
}

export interface ArrivalSummary {
  arrivals: Arrival[];
  /** Tasks with a deadline still ahead that the plan finishes by then, and those it does not. */
  onTime: number;
  late: number;
  /** Tasks whose deadline has already passed (in neither of the above unless there is no time for them at all). */
  overdue: number;
  /**
   * Work that needs the study time before a deadline, and the time there is
   * for it. When something does not fit these are the conflict's own figures
   * (available − needed = −shortfall); otherwise all dated work up to the
   * last deadline, and available is never below needed.
   */
  neededMinutes: number;
  availableMinutes: number;
}

export function arrivalForecast(f: Forecast, tasks: Task[], today: DateKey): ArrivalSummary {
  const open = tasks.filter((t) => t.status === "active" && !t.recurrence && t.estimatedMinutes > 0 && t.remainingMinutes > 0);
  const arrivals: Arrival[] = open.map((task) => {
    const plan = scheduleFor(f, task.id);
    const short = Math.round(f.unscheduled[task.id] ?? 0);
    // From the unrounded days: a plan rounded per day may look a minute off.
    const placed = f.days.reduce((sum, d) => sum + (d.allocations[task.id] ?? 0) + (d.committed[task.id] ?? 0), 0);
    const unplanned = Math.max(short, Math.floor(task.remainingMinutes - placed + 0.01));
    const arrives = plan.length && unplanned <= 0 ? plan[plan.length - 1].date : null;
    const slackDays = task.deadline && arrives && !isOverdue(task, today) ? diffDays(arrives, task.deadline) : null;
    return { task, plan, arrives, short, unplanned, slackDays };
  });
  // Nearest deadline first; Someday work last.
  arrivals.sort((a, b) => (a.task.deadline ?? "9999").localeCompare(b.task.deadline ?? "9999") || a.task.title.localeCompare(b.task.title));

  const dated = arrivals.filter((a) => a.task.deadline);
  const late = dated.filter((a) => a.short > 0).length;
  const overdue = dated.filter((a) => a.short <= 0 && isOverdue(a.task, today)).length;
  const counts = { arrivals, onTime: dated.length - late - overdue, late, overdue };

  const conflict = worstConflict(f);
  if (conflict) return { ...counts, neededMinutes: conflict.requiredMinutes, availableMinutes: conflict.availableMinutes };

  const ids = new Set(dated.map((a) => a.task.id));
  const last = dated.reduce<DateKey | null>((m, a) => {
    const until = a.arrives && a.arrives > a.task.deadline! ? a.arrives : a.task.deadline!;
    return !m || until > m ? until : m;
  }, null);
  const daily = new Set(tasks.filter((t) => t.recurrence).map((t) => t.id));
  let available = 0;
  for (const d of f.days) {
    if (!last || d.date < today || d.date > last) continue;
    // Free time, plus what tonight's route already holds of this work, minus what daily tasks take.
    available += d.capacity;
    for (const [id, minutes] of Object.entries(d.committed)) if (ids.has(id)) available += minutes;
    for (const [id, minutes] of Object.entries(d.allocations)) if (daily.has(id)) available -= minutes;
  }
  return { ...counts, neededMinutes: Math.round(dated.reduce((s, a) => s + a.task.remainingMinutes, 0)), availableMinutes: Math.round(available) };
}
