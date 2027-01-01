/**
 * Goals: an exam or a deadline, everything that has to be done before it,
 * and an honest answer to "will I finish in time?".
 *
 * A goal is stored as a `Line`; its scope is ordinary tasks attached to it,
 * so the allocator plans them like any other work.
 */
import { newId } from "./ids";
import { lastDayBefore, replan, type OpResult, type TaskDraft } from "./ops";
import type { ArrivalSummary } from "./arrival";
import { awaitingConfirmation } from "./journey";
import { addDays, diffDays } from "./time";
import type { DateKey, Line, NocturneData, Task } from "./types";

// ---------------------------------------------------------------------------
// Reading a pasted scope
// ---------------------------------------------------------------------------

export interface ScopeItem {
  title: string;
  minutes: number;
}

/** A paste longer than this is not a syllabus. */
export const MAX_SCOPE = 80;

const UNIT = "단원|장|강|과|챕터|회차|회|chapters?|units?|lessons?|parts?|weeks?|章|課|回|单元|單元|课";
const RANGE_BEFORE = new RegExp(`^(.*?)(제|第)?(\\d{1,3})\\s*[-~–〜～]\\s*(\\d{1,3})\\s*(${UNIT})(.*)$`, "i");
const RANGE_AFTER = new RegExp(`^(.*?)\\b(chapters?|units?|lessons?|parts?|weeks?)\\s+(\\d{1,3})\\s*[-~–]\\s*(\\d{1,3})(.*)$`, "i");
const HOURS = /(\d+(?:\.\d+)?)\s*(?:시간|hours?|hrs?|h(?![a-z])|時間|小时)(?:\s*(반|半|and a half))?(?:\s*(\d{1,2})\s*(?:분|minutes?|mins?|m(?![a-z])|分))?/i;
const MINUTES = /(\d{1,3})\s*(?:분|minutes?|mins?|m(?![a-z])|分钟|分)/i;

/** The time written on a line, and the line without it. */
function takeTime(line: string): { rest: string; minutes: number | null } {
  const h = HOURS.exec(line);
  const m = h ? null : MINUTES.exec(line);
  const hit = h ?? m;
  if (!hit) return { rest: line, minutes: null };
  const minutes = h ? Number(h[1]) * 60 + (h[2] ? 30 : 0) + Number(h[3] ?? 0) : Number(m![1]);
  const rest = (line.slice(0, hit.index) + line.slice(hit.index + hit[0].length)).replace(/[(（[]\s*[)）\]]/g, "").replace(/[\s,:·–-]+$/, "");
  return { rest, minutes: Math.min(24 * 60, Math.max(5, Math.round(minutes))) };
}

/** "3-5단원 함수" becomes 3단원, 4단원 and 5단원, each keeping the words around it. */
function expandRange(title: string): string[] {
  const a = RANGE_BEFORE.exec(title);
  const b = a ? null : RANGE_AFTER.exec(title);
  const from = Number(a ? a[3] : b?.[3]);
  const to = Number(a ? a[4] : b?.[4]);
  if (!(a || b) || to <= from || to - from > 40) return [title];
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i;
    const one = a ? `${a[1]}${a[2] ?? ""}${n}${/^[a-z]/i.test(a[5]) ? " " : ""}${a[5]}${a[6]}` : `${b![1]}${b![2].replace(/s$/i, "")} ${n}${b![5]}`;
    return one.replace(/\s+/g, " ").trim();
  });
}

/**
 * Read a scope typed or pasted as a list, one thing per line (or a single
 * line separated by commas). A time on a line is that item's; the rest take
 * `defaultMinutes`.
 */
export function parseScope(text: string, defaultMinutes: number): ScopeItem[] {
  let lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 1) lines = lines[0].split(/[,、，]/).map((l) => l.trim()).filter(Boolean);
  const items: ScopeItem[] = [];
  for (const raw of lines) {
    const line = raw.replace(/^(?:[-*•·▪◦–—]|\[[ x]?\]|\d{1,2}[.)](?=\s))\s*/i, "").trim();
    const { rest, minutes } = takeTime(line);
    const title = rest.trim();
    if (!title) continue;
    for (const one of expandRange(title)) {
      items.push({ title: one.slice(0, 120), minutes: minutes ?? defaultMinutes });
      if (items.length >= MAX_SCOPE) return items;
    }
  }
  return items;
}

// ---------------------------------------------------------------------------
// Making a goal
// ---------------------------------------------------------------------------

export interface GoalDraft {
  title: string;
  targetDate: DateKey | null;
  items: ScopeItem[];
  /** Name of a last review before the day, or null for none. */
  review: string | null;
}

/** A last look over everything: a fifth of the work, between half an hour and three hours. */
export function reviewMinutes(items: ScopeItem[]): number {
  const total = items.reduce((a, i) => a + i.minutes, 0);
  return Math.min(180, Math.max(30, Math.round((total * 0.2) / 10) * 10));
}

/** The tasks a goal's scope becomes. Work ends the day before the goal; the day itself is for the exam. */
export function goalTasks(goal: GoalDraft, today: DateKey): Pick<TaskDraft, "title" | "deadline" | "estimatedMinutes" | "importance">[] {
  const at = (daysBefore: number) => {
    if (!goal.targetDate) return null;
    const d = addDays(goal.targetDate, -daysBefore);
    return d < today ? today : d;
  };
  const withReview = goal.review !== null && goal.items.length > 0;
  const tasks = goal.items.map((i) => ({ title: i.title, deadline: at(withReview ? 2 : 1), estimatedMinutes: i.minutes, importance: 4 as const }));
  if (!withReview) return tasks;
  return [...tasks, { title: goal.review!, deadline: at(1), estimatedMinutes: reviewMinutes(goal.items), importance: 5 as const }];
}

/** Put scope on a goal that exists, and re-plan once. */
export function addScope(data: NocturneData, line: Line, goal: Pick<GoalDraft, "items" | "review">, now: Date, today: DateKey): OpResult {
  const drafts = goalTasks({ title: line.title, targetDate: line.targetDate, ...goal }, today);
  if (drafts.length === 0) return { data, change: null };
  const tasks: Task[] = drafts.map((t, i) => {
    // A millisecond apart, so equal deadlines are studied in the order they were written.
    const at = new Date(now.getTime() + i).toISOString();
    return {
      id: newId(),
      userId: data.profile.id,
      description: "",
      userEstimatedMinutes: null,
      interest: 3,
      difficulty: 3,
      splittable: true,
      minSessionMinutes: 25,
      maxSessionMinutes: 60,
      recurrence: null,
      lineId: line.id,
      ...t,
      remainingMinutes: t.estimatedMinutes,
      status: "active",
      createdAt: at,
      updatedAt: at,
      completedAt: null,
    };
  });
  return replan({ ...data, tasks: [...data.tasks, ...tasks] }, "task-change", now);
}

/** Save a goal with its whole scope. */
export function addGoal(data: NocturneData, goal: GoalDraft, now: Date, today: DateKey): OpResult & { line: Line } {
  const line: Line = {
    id: newId(),
    userId: data.profile.id,
    title: goal.title.trim(),
    description: "",
    targetDate: goal.targetDate,
    createdAt: now.toISOString(),
  };
  return { ...addScope({ ...data, lines: [...data.lines, line] }, line, goal, now, today), line };
}

/**
 * The exam moved: its unfinished work moves with it by the same number of
 * days, never past the day before and never into the past.
 */
export function moveGoalDate(data: NocturneData, lineId: string, to: DateKey | null, now: Date, today: DateKey): OpResult {
  const line = data.lines.find((l) => l.id === lineId);
  if (!line || line.targetDate === to) return { data, change: null };
  const from = line.targetDate;
  const last = to ? lastDayBefore(to, today) : null;
  const shifted = (deadline: DateKey | null): DateKey | null => {
    if (!to || !last) return deadline === null || from === null || deadline > from ? deadline : null;
    const moved = deadline && from ? addDays(deadline, diffDays(from, to)) : last;
    return moved < today ? today : moved > last ? last : moved;
  };
  const tasks = data.tasks.map((t) =>
    t.lineId === lineId && !t.recurrence && t.status !== "done" && t.status !== "archived" ? { ...t, deadline: shifted(t.deadline), updatedAt: now.toISOString() } : t,
  );
  const lines = data.lines.map((l) => (l.id === lineId ? { ...l, targetDate: to } : l));
  return replan({ ...data, lines, tasks }, "task-change", now);
}

// ---------------------------------------------------------------------------
// Where a goal stands
// ---------------------------------------------------------------------------

export type GoalState =
  /** Nothing attached yet. */
  | "empty"
  /** Everything done. */
  | "done"
  /** The plan finishes in time. */
  | "on-track"
  /** Some of it does not fit before the day. */
  | "short"
  /** The day has passed with work left. */
  | "past"
  /** No date: it is worked on when there is room. */
  | "open";

export interface GoalStatus {
  state: GoalState;
  total: number;
  left: number;
  fraction: number;
  tasksDone: number;
  tasksTotal: number;
  /** Days until the goal (0 = today); null without a date. */
  daysLeft: number | null;
  /** The day the plan finishes the last of it; null while part of it has no day yet. */
  finishes: DateKey | null;
  /** Minutes that do not fit before the day. */
  short: number;
  /** Tasks whose planned time is used up, waiting to be confirmed as finished. */
  waiting: number;
  /** Tasks without an estimate, which the plan knows nothing about. */
  unestimated: number;
  /** Average minutes on the days the plan works on it. */
  perDay: number;
}

export function goalStatus(line: Line, tasks: Task[], arrivals: ArrivalSummary, today: DateKey): GoalStatus {
  const mine = tasks.filter((t) => t.lineId === line.id && t.status !== "archived");
  const work = mine.filter((t) => !t.recurrence);
  const total = work.reduce((a, t) => a + t.estimatedMinutes, 0);
  const left = Math.round(work.reduce((a, t) => a + (t.status === "done" ? 0 : t.remainingMinutes), 0));
  const tasksDone = work.filter((t) => t.status === "done").length;
  const daysLeft = line.targetDate ? diffDays(today, line.targetDate) : null;

  const plans = arrivals.arrivals.filter((a) => a.task.lineId === line.id);
  const unplanned = plans.some((a) => a.unplanned > 0);
  const finishes = unplanned ? null : plans.reduce<DateKey | null>((m, a) => (a.arrives && (!m || a.arrives > m) ? a.arrives : m), null);
  const days = new Map<DateKey, number>();
  for (const a of plans) for (const d of a.plan) days.set(d.date, (days.get(d.date) ?? 0) + d.minutes);
  const perDay = days.size ? Math.round([...days.values()].reduce((a, b) => a + b, 0) / days.size) : 0;
  // What no day up to the goal holds, whether it has no day at all or a later one.
  const target = line.targetDate;
  const tooLate = (p: (typeof plans)[number]) => p.plan.reduce((a, d) => a + (d.date > target! ? d.minutes : 0), 0);
  const short = target && target >= today ? plans.reduce((a, p) => a + p.unplanned + tooLate(p), 0) : plans.reduce((a, p) => a + p.short, 0);

  // Only repeating tasks: there is nothing to finish, so the day passing ends the goal.
  const allDone = work.length > 0 ? tasksDone === work.length : mine.length > 0 && daysLeft !== null && daysLeft < 0;
  const state: GoalState =
    mine.length === 0
      ? "empty"
      : allDone
        ? "done"
        : daysLeft !== null && daysLeft < 0
          ? "past"
          : daysLeft === null
            ? "open"
            : short > 0
              ? "short"
              : "on-track";
  return {
    state,
    total,
    left,
    // The last percent is the traveller's to give: time used up is not yet "finished".
    fraction: allDone ? 1 : total > 0 ? Math.min(0.99, Math.max(0, (total - left) / total)) : 0,
    tasksDone,
    tasksTotal: work.length,
    daysLeft,
    finishes,
    short,
    waiting: work.filter(awaitingConfirmation).length,
    unestimated: work.filter((t) => t.status === "inbox").length,
    perDay,
  };
}
