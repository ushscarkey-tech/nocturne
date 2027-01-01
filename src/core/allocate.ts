/**
 * Long-term allocation: decide how many minutes of each task happen on each
 * day between now and its deadline.
 *
 * Strategy
 * - Earliest deadline first; ties broken by importance.
 * - Each task is water-filled across the days before its deadline, choosing
 *   the least loaded day with a slight bias toward earlier days. The deadline
 *   day itself is kept as a buffer and only used when nothing else fits.
 * - Recurring tasks reserve their daily/weekly occurrence first.
 * - Someday tasks (no deadline) only use spare capacity in the coming week.
 * - Overdue work can't be on time any more: it goes to the first days with room.
 * - A shortfall is what this very plan leaves out before a deadline, so the
 *   conflict, the arrival forecast and the goals always name the same minutes.
 */
import { availabilityForDate, breakAfter, capacityOf, clipIntervals, subtractIntervals, type Interval, type Stops } from "./availability";
import { creditedOn, remainingSeconds, spanOf } from "./sessions";
import { addDays, dayOfWeek, diffDays, roundTo, roundUp, serviceDate, serviceMinutes } from "./time";
import type { DateKey, StudySession, StudyWindow, Task } from "./types";

export const DEFAULT_HORIZON = 14;
/** Long enough for an exam a school year away: a day past the horizon would count as "doesn't fit". */
export const MAX_HORIZON = 366;
const PREFERRED_CHUNK = 50;

export interface AllocatorInput {
  tasks: Task[];
  windows: StudyWindow[];
  sessions: StudySession[];
  now: Date;
  /** Treat today's unlocked planned stations as fixed (forecast mode). */
  keepTodayPlan: boolean;
  /** Tasks that must not be placed today (e.g. skipped today). */
  excludeToday?: ReadonlySet<string>;
  /** Minutes past midnight from which today's capacity counts (defaults to now). */
  todayFrom?: number;
  /** Station Stop length (the traveller's setting). */
  stops?: Stops;
}

export interface DayPlan {
  date: DateKey;
  index: number;
  intervals: Interval[];
  capacity: number;
  load: number;
  allocations: Record<string, number>;
  committed: Record<string, number>;
}

export interface Conflict {
  deadline: DateKey;
  requiredMinutes: number;
  availableMinutes: number;
  shortfallMinutes: number;
  taskIds: string[];
}

export interface Forecast {
  today: DateKey;
  days: DayPlan[];
  /** Deadline work that could not be placed before its deadline. */
  unscheduled: Record<string, number>;
  conflicts: Conflict[];
  overdueTaskIds: string[];
}

export function isRecurring(t: Task): boolean {
  return t.recurrence !== null;
}

export function isSchedulable(t: Task): boolean {
  return t.status === "active" && t.estimatedMinutes > 0 && (isRecurring(t) || t.remainingMinutes > 0);
}

export function recursOn(t: Task, date: DateKey): boolean {
  if (!t.recurrence) return false;
  if (t.deadline && date > t.deadline) return false;
  if (t.createdAt && date < serviceDate(new Date(t.createdAt))) return false;
  if (t.recurrence.freq === "daily") return true;
  return t.recurrence.days.includes(dayOfWeek(date));
}

/** The deadline has passed: the work is still planned, but it can no longer be on time. */
export function isOverdue(t: Task, today: DateKey): boolean {
  return !isRecurring(t) && t.deadline !== null && t.deadline < today;
}

/** Busy blocks (in minutes past midnight) and committed work per task for a day. */
function fixedOn(
  sessions: StudySession[],
  date: DateKey,
  today: DateKey,
  now: Date,
  keepTodayPlan: boolean,
  stops: Stops = "normal",
): { blocks: Interval[]; committed: Record<string, number> } {
  const blocks: Interval[] = [];
  const committed: Record<string, number> = {};
  const nowMin = date === today ? serviceMinutes(now, today) : 0;
  for (const s of sessions) {
    if (s.date !== date) continue;
    let work = 0;
    if (s.status === "active") {
      blocks.push({ start: nowMin, end: nowMin + remainingSeconds(s, now) / 60 + breakAfter(s.plannedMinutes, stops) });
      // All of it, not just what is left on the clock: the task is credited only when
      // the station closes, so the minutes already ridden would be planned twice.
      work = s.workMinutes;
    } else if (s.status === "planned" && (s.locked || (keepTodayPlan && date === today))) {
      const span = spanOf(s);
      blocks.push({ start: span.start, end: span.end + breakAfter(s.plannedMinutes, stops) });
      work = s.workMinutes;
    }
    if (work > 0) committed[s.taskId] = (committed[s.taskId] ?? 0) + work;
  }
  return { blocks, committed };
}

export function allocate(input: AllocatorInput): Forecast {
  const { tasks, windows, sessions, now, keepTodayPlan } = input;
  const today = serviceDate(now);
  const excludeToday = input.excludeToday ?? new Set<string>();

  const active = tasks.filter(isSchedulable);
  const deadlineTasks = active.filter((t) => !isRecurring(t) && t.deadline !== null);
  const somedayTasks = active.filter((t) => !isRecurring(t) && t.deadline === null);
  const recurringTasks = active.filter(isRecurring);

  const lastDeadline = deadlineTasks.reduce((max, t) => Math.max(max, diffDays(today, t.deadline!)), 0);
  const horizon = Math.min(MAX_HORIZON, Math.max(DEFAULT_HORIZON, lastDeadline + 1));

  // ---- Day capacities -------------------------------------------------------
  const days: DayPlan[] = [];
  const ahead = sessions.filter((s) => s.date >= today && (s.status === "active" || s.status === "planned"));
  // A station never stands for more than its task still needs (progress logged mid-ride).
  const needed = new Map(tasks.filter((t) => !isRecurring(t)).map((t) => [t.id, isSchedulable(t) ? t.remainingMinutes : 0]));
  for (let i = 0; i < horizon; i++) {
    const date = addDays(today, i);
    let intervals = availabilityForDate(windows, date);
    const { blocks, committed } = fixedOn(ahead, date, today, now, keepTodayPlan, input.stops);
    for (const id of Object.keys(committed)) {
      const left = needed.get(id);
      if (left === undefined) continue;
      committed[id] = Math.min(committed[id], left);
      needed.set(id, left - committed[id]);
      if (committed[id] <= 0) delete committed[id];
    }
    if (i === 0) intervals = clipIntervals(intervals, roundUp(input.todayFrom ?? serviceMinutes(now, today), 5));
    intervals = subtractIntervals(intervals, blocks);
    days.push({ date, index: i, intervals, capacity: Math.floor(capacityOf(intervals, input.stops)), load: 0, allocations: {}, committed });
  }

  const committedTotal = (taskId: string) => days.reduce((sum, d) => sum + (d.committed[taskId] ?? 0), 0);
  const free = (d: DayPlan) => Math.max(0, d.capacity - d.load);
  const give = (d: DayPlan, taskId: string, minutes: number) => {
    if (minutes <= 0) return;
    d.allocations[taskId] = (d.allocations[taskId] ?? 0) + minutes;
    d.load += minutes;
  };
  // In forecast mode tonight's route is authoritative, so nothing new lands today.
  const allowedOn = (t: Task, d: DayPlan) => !(d.index === 0 && (keepTodayPlan || excludeToday.has(t.id)));

  // ---- Recurring occurrences ------------------------------------------------
  const recurringTaken = days.map(() => 0);
  for (const d of days) {
    for (const t of recurringTasks) {
      if (!recursOn(t, d.date) || !allowedOn(t, d)) continue;
      let need = t.estimatedMinutes - (d.committed[t.id] ?? 0);
      if (d.index === 0) need -= creditedOn(sessions, t.id, d.date);
      need = Math.max(0, need);
      const taken = Math.min(need, free(d));
      // What a day can't hold of a daily task rests; it is not owed to a deadline.
      recurringTaken[d.index] += taken;
      give(d, t.id, taken);
    }
  }

  // ---- Deadline work (EDF) ---------------------------------------------------
  const due = new Map(deadlineTasks.map((t) => [t.id, Math.max(0, diffDays(today, t.deadline!))]));
  const deadlineIndex = (t: Task) => due.get(t.id)!;
  /** The last day a task may be planned on. */
  const lastIndex = (t: Task) => (isOverdue(t, today) ? horizon - 1 : Math.min(deadlineIndex(t), horizon - 1));
  const byUrgency = [...deadlineTasks].sort(
    (a, b) => deadlineIndex(a) - deadlineIndex(b) || b.importance - a.importance || a.createdAt.localeCompare(b.createdAt),
  );
  const unscheduled: Record<string, number> = {};
  const allocatable: Record<string, number> = {};

  for (const t of byUrgency) {
    let left = Math.max(0, t.remainingMinutes - committedTotal(t.id));
    allocatable[t.id] = left;
    if (left <= 0) continue;
    if (isOverdue(t, today)) {
      for (const d of days) if (left > 0) left = distribute(t, left, [d], true);
      if (left > 0) unscheduled[t.id] = left;
      continue;
    }
    const dl = lastIndex(t);
    const soft = dl >= 1 ? dl - 1 : 0;
    // 1) spread across the days before the buffer; 2) let those days take
    // more; 3) only then touch the deadline day itself.
    left = distribute(t, left, days.slice(0, soft + 1), false);
    if (left > 0) left = distribute(t, left, days.slice(0, soft + 1), true);
    if (left > 0) left = distribute(t, left, days.slice(0, dl + 1), true);
    // Minutes too few for a station of their own still lengthen one of the task's
    // stations that day: never say "doesn't fit" with time standing empty.
    for (const d of days.slice(0, dl + 1)) {
      const extra = t.splittable && (d.allocations[t.id] ?? 0) > 0 ? Math.min(left, free(d)) : 0;
      give(d, t.id, extra);
      left -= extra;
    }
    if (left > 0) unscheduled[t.id] = left;
  }

  // ---- A goal's work in the order it was written ------------------------------
  // The spread above decides how much of a goal each day takes; which part of it
  // comes when follows the list (chapter 1 before chapter 6, the review last).
  const goals = new Map<string, Task[]>();
  for (const t of byUrgency) {
    if (t.lineId && t.splittable && (allocatable[t.id] ?? 0) > 0) goals.set(t.lineId, [...(goals.get(t.lineId) ?? []), t]);
  }
  for (const group of goals.values()) {
    if (group.length > 1) inOrder(group.sort((a, b) => a.deadline!.localeCompare(b.deadline!) || a.createdAt.localeCompare(b.createdAt)));
  }

  // ---- Someday work in spare capacity -----------------------------------------
  const someday = [...somedayTasks].sort(
    (a, b) => b.importance - a.importance || a.createdAt.localeCompare(b.createdAt),
  );
  for (const t of someday) {
    const left = Math.max(0, t.remainingMinutes - committedTotal(t.id));
    if (left > 0) distribute(t, left, days.slice(0, 7), false, true);
  }

  /** Deal the days' shares of one goal out again, earliest work first. Loads per day stay as they are. */
  function inOrder(group: Task[]) {
    const before = days.map((d) => ({ ...d.allocations }));
    const left = new Map(group.map((t) => [t.id, days.reduce((sum, d) => sum + (d.allocations[t.id] ?? 0), 0)]));
    let late = false;
    for (const d of days) {
      let share = group.reduce((sum, t) => sum + (d.allocations[t.id] ?? 0), 0);
      for (const t of group) delete d.allocations[t.id];
      for (const t of group) {
        const part = allowedOn(t, d) ? Math.min(share, left.get(t.id)!) : 0;
        if (part <= 0) continue;
        d.allocations[t.id] = part;
        left.set(t.id, left.get(t.id)! - part);
        share -= part;
        late ||= d.index > lastIndex(t);
      }
      late ||= share > 0.5;
    }
    // Something would have ended up late or nowhere: keep the first spread.
    if (late) {
      days.forEach((d, i) => (d.allocations = before[i]));
      return;
    }
    // A few minutes alone on a day are no station: join them to the task's neighbouring day.
    for (const t of group) {
      const on = days.filter((d) => (d.allocations[t.id] ?? 0) > 0);
      on.forEach((d, i) => {
        const crumb = d.allocations[t.id] ?? 0;
        if (on.length < 2 || crumb <= 0 || crumb >= Math.min(20, t.minSessionMinutes)) return;
        const to = [on[i - 1], on[i + 1]].find((x) => x && (x.allocations[t.id] ?? 0) > 0 && free(x) >= crumb);
        if (!to) return;
        delete d.allocations[t.id];
        d.load -= crumb;
        give(to, t.id, crumb);
      });
    }
  }

  function distribute(t: Task, amount: number, range: DayPlan[], tight: boolean, spareOnly = false): number {
    let left = amount;
    if (range.length === 0) return left;
    const chunkMin = Math.min(t.minSessionMinutes, left);
    const chunkMax = t.splittable ? Math.max(t.maxSessionMinutes, chunkMin) : left;
    const target = t.splittable
      ? Math.min(chunkMax, Math.max(chunkMin, roundTo(Math.max(left / range.length, Math.min(PREFERRED_CHUNK, chunkMax)), 5)))
      : left;
    // A task normally takes at most one long station per day; when time is
    // tight it may take whatever the day can give.
    const dailyCap = tight ? Infinity : Math.max(chunkMax, target);
    const excluded = new Set<number>();

    while (left > 0) {
      let best: DayPlan | null = null;
      let bestScore = Infinity;
      for (const d of range) {
        if (excluded.has(d.index) || !allowedOn(t, d)) continue;
        const already = d.allocations[t.id] ?? 0;
        const room = Math.min(free(d), dailyCap - already);
        const needed = t.splittable ? Math.min(chunkMin, left) : left;
        if (room < needed) continue;
        if (spareOnly && (already > 0 || (d.load + needed) / Math.max(1, d.capacity) > 0.9)) continue;
        const ratio = d.capacity > 0 ? d.load / d.capacity : 1;
        const score = ratio + 0.15 * (d.index / Math.max(1, range.length)) + (already > 0 ? 0.6 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = d;
        }
      }
      if (!best) break;
      const already = best.allocations[t.id] ?? 0;
      const room = Math.min(free(best), dailyCap - already);
      let give_ = Math.min(target, left, room);
      if (t.splittable && give_ < left) {
        const rounded = Math.floor(give_ / 5) * 5;
        give_ = rounded >= chunkMin ? rounded : give_;
        // Avoid leaving a crumb smaller than a useful session behind:
        // take it all if there's room, otherwise leave one proper session.
        if (left - give_ > 0 && left - give_ < chunkMin) {
          if (room >= left) give_ = left;
          else if (left - chunkMin >= chunkMin) give_ = left - chunkMin;
        }
      }
      if (give_ <= 0) {
        excluded.add(best.index);
        continue;
      }
      give(best, t.id, give_);
      left -= give_;
      if (spareOnly) excluded.add(best.index);
    }
    return left;
  }

  // ---- Shortfalls ---------------------------------------------------------------
  const conflicts: Conflict[] = [];
  const isShort = byUrgency.some((t) => (unscheduled[t.id] ?? 0) > 0.5);
  for (const dl of isShort ? [...new Set(byUrgency.map(lastIndex))].sort((a, b) => a - b) : []) {
    const involved = byUrgency.filter((t) => lastIndex(t) <= dl);
    const shortfall = involved.reduce((sum, t) => sum + (unscheduled[t.id] ?? 0), 0);
    if (shortfall <= 0.5) continue;
    const required =
      involved.reduce((sum, t) => sum + (allocatable[t.id] ?? 0), 0) + recurringTaken.slice(0, dl + 1).reduce((a, b) => a + b, 0);
    conflicts.push({
      deadline: days[dl].date,
      requiredMinutes: Math.round(required),
      availableMinutes: Math.round(required) - Math.round(shortfall),
      shortfallMinutes: Math.round(shortfall),
      taskIds: involved.map((t) => t.id),
    });
  }

  const overdueTaskIds = deadlineTasks.filter((t) => t.deadline! < today).map((t) => t.id);
  return { today, days, unscheduled, conflicts, overdueTaskIds };
}

/** The single most severe conflict, for the "Route conflict" notice. */
export function worstConflict(f: Forecast): Conflict | null {
  return f.conflicts.reduce<Conflict | null>((w, c) => (!w || c.shortfallMinutes > w.shortfallMinutes ? c : w), null);
}

/** Per-task list of future days with allocated minutes (for task detail). */
export function scheduleFor(f: Forecast, taskId: string): { date: DateKey; minutes: number }[] {
  return f.days
    .map((d) => ({ date: d.date, minutes: Math.round((d.allocations[taskId] ?? 0) + (d.committed[taskId] ?? 0)) }))
    .filter((d) => d.minutes > 0);
}
