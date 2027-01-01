/**
 * Task operations as pure functions: data in, next data (and the route
 * change it caused) out. The app's actions and the MCP server both use
 * these, so a task added from Claude plans exactly like one added in-app.
 */
import * as engine from "./journey";
import { newId } from "./ids";
import { schedulingProfile, type FocusProfile } from "./learning";
import { planToday, renumberDay } from "./planner";
import { availabilityForDate, MIN_USEFUL_MINUTES, stopsOf } from "./availability";
import { activeSession, remainingSeconds, spanOf, upcomingOn } from "./sessions";
import { addDays, atMinutes, DAY_START_MINUTES, isHM, minutesFrom, parseHM, serviceDate } from "./time";
import type { DateKey, FocusLevel, NocturneData, ReplanReason, RouteChange, Step, StudySession, Task } from "./types";

export interface OpResult {
  data: NocturneData;
  change: RouteChange | null;
}

export interface TaskDraft {
  title: string;
  description: string;
  deadline: string | null;
  estimatedMinutes: number;
  interest: Task["interest"];
  difficulty: Task["difficulty"];
  importance: Task["importance"];
  splittable: boolean;
  minSessionMinutes: number;
  maxSessionMinutes: number;
  recurrence: Task["recurrence"];
  lineId: string | null;
  /** Set when the traveller chose a calibrated estimate over their own. */
  userEstimatedMinutes?: number | null;
  steps?: Step[];
}

export type TaskPatch = Partial<TaskDraft> & { remainingMinutes?: number };

const iso = (d: Date) => d.toISOString();

export function recordChange(data: NocturneData, change: RouteChange | null): NocturneData {
  if (!change) return data;
  const journey = engine.journeyFor(data, serviceDate(new Date(change.at)));
  if (!journey || !journey.startedAt) return data;
  const updated = { ...journey, routeChanges: journey.routeChanges + 1, changeLog: [...journey.changeLog, change] };
  return { ...data, journeys: data.journeys.map((j) => (j.id === journey.id ? updated : j)) };
}

/** Last day work for a goal may be due: the day before it, or today when that has gone. */
export function lastDayBefore(target: DateKey, today: DateKey): DateKey {
  const last = addDays(target, -1);
  return last < today ? today : last;
}

/**
 * Work on a dated goal is due before the goal. A task without a deadline, or
 * with one after the day, would leave the goal "on track" with work the plan
 * never has to finish in time. Returns the same data when nothing is off.
 */
export function alignDeadlines(data: NocturneData, today: DateKey): NocturneData {
  const targets = new Map(data.lines.filter((l) => l.targetDate && l.targetDate >= today).map((l) => [l.id, l.targetDate!]));
  if (targets.size === 0) return data;
  let changed = false;
  const tasks = data.tasks.map((t) => {
    const target = t.lineId ? targets.get(t.lineId) : undefined;
    if (!target || t.recurrence || t.status === "done" || t.status === "archived") return t;
    if (t.deadline !== null && t.deadline <= target) return t;
    changed = true;
    return { ...t, deadline: lastDayBefore(target, today) };
  });
  return changed ? { ...data, tasks } : data;
}

/** The running station stands for no more work than its task still needs (it was shortened, or done elsewhere). */
function fitRunning(data: NocturneData): NocturneData {
  const s = activeSession(data.sessions);
  const t = s && data.tasks.find((x) => x.id === s.taskId);
  if (!s || !t || t.recurrence || t.status !== "active" || s.workMinutes <= t.remainingMinutes) return data;
  return { ...data, sessions: data.sessions.map((x) => (x.id === s.id ? { ...x, workMinutes: t.remainingMinutes } : x)) };
}

type ReplanOptions = {
  mode?: "reoptimize" | "retime";
  order?: string[];
  focus?: FocusLevel;
  /** The learned pattern, when the caller re-plans many times over and already has it. */
  focusProfile?: FocusProfile | null;
};

/**
 * Rebuild or retime tonight's future stations. Once the night has ended the
 * route stays as it was, unless the traveller changes their tasks or
 * Service Time while there is time left: then the line reopens if work fits.
 */
export function replan(input: NocturneData, reason: ReplanReason, now: Date, opts: ReplanOptions = {}): OpResult {
  const data = fitRunning(alignDeadlines(input, serviceDate(now)));
  const journey = engine.journeyFor(data, serviceDate(now));
  if (journey?.phase === "final") return (reason === "task-change" && reopen(data, now, opts)) || { data, change: null };
  const startFrom = journey?.phase === "stop" && journey.stopEndsAt ? new Date(journey.stopEndsAt) : undefined;
  // A focus given here ("How are you tonight?") is a fresh report; otherwise
  // the evening's fatigue counts from the last one.
  const lastMark = journey?.focusLog.at(-1)?.at;
  const focusSince = opts.focus ? now : lastMark ? new Date(lastMark) : undefined;
  const result = planToday(
    {
      tasks: data.tasks,
      windows: data.windows,
      sessions: data.sessions,
      userId: data.profile.id,
      focusProfile: opts.focusProfile !== undefined ? opts.focusProfile : schedulingProfile(data, now),
      stops: stopsOf(data.profile),
    },
    {
      now,
      focus: opts.focus ?? journey?.focus ?? "steady",
      mode: opts.mode ?? "reoptimize",
      reason,
      order: opts.order,
      startFrom,
      focusSince,
    },
  );
  let next: NocturneData = { ...data, sessions: result.sessions };
  // Mid-journey, the reported focus becomes the night's signal, so later
  // re-plans (a task edit, a removed station) keep planning for it.
  if (opts.focus && journey?.startedAt && journey.focus !== opts.focus) {
    const updated = { ...journey, focus: opts.focus, focusLog: [...journey.focusLog, { at: iso(now), level: opts.focus }] };
    next = { ...next, journeys: next.journeys.map((j) => (j.id === journey.id ? updated : j)) };
  }
  next = recordChange(next, result.change);
  return { data: engine.settlePhase(next, now), change: result.change };
}

/** The ended night with its line open again for boarding, or null when nothing fits in the time left. */
function reopen(data: NocturneData, now: Date, opts: ReplanOptions): OpResult | null {
  const date = serviceDate(now);
  if (engine.serviceLeft(data, now) < MIN_USEFUL_MINUTES) return null;
  // Stations left behind when the night ended hand their work back.
  const sessions = data.sessions.filter((s) => !(s.date === date && s.endedBy === "unreached"));
  const journeys = data.journeys.map((j) => (j.date === date ? { ...j, phase: "boarding" as const, completedAt: null, stopEndsAt: null } : j));
  const result = replan({ ...data, sessions, journeys }, "task-change", now, opts);
  return upcomingOn(result.data.sessions, date).length > 0 ? result : null;
}

/**
 * Settle stale journeys and make sure tonight has a route that can still be
 * ridden. Returns the same data when there is nothing to do, so it can be
 * called every minute.
 */
export function ensureDay(data: NocturneData, now: Date): NocturneData {
  const today = serviceDate(now);
  let next = freshSteps(alignDeadlines(engine.settleStale(data, now), today), today);
  const hasToday = next.sessions.some((s) => s.date === today) || engine.journeyFor(next, today);
  if (!hasToday) {
    const planned = planToday(
      {
        tasks: next.tasks,
        windows: next.windows,
        sessions: next.sessions,
        userId: next.profile.id,
        // The first route of the day follows the learned pattern too, not only re-plans.
        focusProfile: schedulingProfile(next, now),
        stops: stopsOf(next.profile),
      },
      { now, focus: "steady", mode: "reoptimize", reason: "initial" },
    );
    // An evening with nothing to ride is left alone, so a call that plans nothing changes nothing.
    if (planned.sessions.some((s) => s.date === today)) next = { ...next, sessions: planned.sessions };
  } else if (overbooked(next, today)) {
    next = replan(next, "initial", now).data;
  }
  return engine.settlePhase(engine.freshen(next, now), now);
}

/** Tonight's route holds work that is no longer there (finished on another device, or in another time zone's evening). */
function overbooked(data: NocturneData, today: DateKey): boolean {
  const planned = new Map<string, number>();
  for (const s of upcomingOn(data.sessions, today)) planned.set(s.taskId, (planned.get(s.taskId) ?? 0) + s.workMinutes);
  const tasks = new Map(data.tasks.map((t) => [t.id, t]));
  return [...planned].some(([id, work]) => {
    const t = tasks.get(id);
    return !t || t.status !== "active" || (!t.recurrence && work > t.remainingMinutes);
  });
}

/** A repeating task's checklist starts over on a new night. */
function freshSteps(data: NocturneData, today: DateKey): NocturneData {
  const stale = (t: Task) => !!t.recurrence && !!t.steps?.some((s) => s.done) && serviceDate(new Date(t.updatedAt)) < today;
  if (!data.tasks.some(stale)) return data;
  return { ...data, tasks: data.tasks.map((t) => (stale(t) ? { ...t, steps: t.steps!.map((s) => ({ ...s, done: false })) } : t)) };
}

const PLANNING_FIELDS: (keyof Task)[] = [
  "deadline",
  "estimatedMinutes",
  "remainingMinutes",
  "interest",
  "difficulty",
  "importance",
  "splittable",
  "minSessionMinutes",
  "maxSessionMinutes",
  "recurrence",
  "status",
];

function affectsPlan(a: Task | undefined, b: Task | undefined): boolean {
  if (!a || !b) return true;
  return PLANNING_FIELDS.some((f) => JSON.stringify(a[f]) !== JSON.stringify(b[f]));
}

function statusFor(d: Pick<TaskDraft, "estimatedMinutes">): Task["status"] {
  return d.estimatedMinutes > 0 ? "active" : "inbox";
}

export function addTask(data: NocturneData, draft: TaskDraft, now: Date): OpResult & { task: Task } {
  const at = iso(now);
  const task: Task = {
    id: newId(),
    userId: data.profile.id,
    userEstimatedMinutes: null,
    ...draft,
    title: draft.title.trim(),
    remainingMinutes: draft.estimatedMinutes,
    status: statusFor(draft),
    createdAt: at,
    updatedAt: at,
    completedAt: null,
  };
  // Firestore refuses a key that is present but undefined.
  if (!task.steps?.length) delete task.steps;
  const next = alignDeadlines({ ...data, tasks: [...data.tasks, task] }, serviceDate(now));
  const result = task.status === "active" ? replan(next, "task-change", now) : { data: next, change: null };
  return { ...result, task: result.data.tasks.find((t) => t.id === task.id)! };
}

/**
 * Minutes left after an edit. A repeating task has its full length each time;
 * otherwise work already done stays done, and never more is left than the whole.
 */
function remainingAfter(before: Task, merged: Task, patch: TaskPatch): number {
  if (merged.status === "done") return 0;
  const whole = merged.estimatedMinutes;
  if (merged.recurrence || before.recurrence) return whole;
  const done = before.estimatedMinutes - before.remainingMinutes;
  const left = patch.remainingMinutes ?? (patch.estimatedMinutes !== undefined ? whole - done : before.remainingMinutes);
  return Math.min(whole, Math.max(0, left));
}

/** The station with a new length, from the same start. */
function lengthOf(s: StudySession, minutes: number): StudySession {
  return { ...s, plannedMinutes: minutes, workMinutes: minutes, plannedEnd: iso(new Date(new Date(s.plannedStart).getTime() + minutes * 60_000)) };
}

export function editTask(data: NocturneData, id: string, patch: TaskPatch, now: Date): OpResult {
  const before = data.tasks.find((t) => t.id === id);
  if (!before || before.status === "archived") return { data, change: null };
  const merged: Task = { ...before, ...patch };
  merged.remainingMinutes = remainingAfter(before, merged, patch);
  if (merged.status !== "done") merged.status = statusFor(merged);
  const running = activeSession(data.sessions)?.taskId === id;
  if (merged.status === "active" && merged.remainingMinutes <= 0 && !merged.recurrence) {
    if (running) {
      // The rest of it was done elsewhere: its station closes as well.
      const asEdited = { ...merged, remainingMinutes: before.remainingMinutes, title: merged.title.trim(), updatedAt: iso(now) };
      return finishTask({ ...data, tasks: data.tasks.map((t) => (t.id === id ? asEdited : t)) }, id, now);
    }
    merged.status = "done";
    merged.completedAt = iso(now);
  }
  // Without an estimate there is nothing to ride: bank what was ridden, then edit.
  if (running && merged.status === "inbox") return editTask(engine.bankActive(data, now, "ended"), id, patch, now);
  const after: Task = { ...merged, title: merged.title.trim(), updatedAt: iso(now) };
  const tooLong = (s: StudySession) =>
    !!after.recurrence && after.estimatedMinutes < before.estimatedMinutes && s.taskId === id && s.status === "planned" && s.locked && s.workMinutes > after.estimatedMinutes;
  // A repeating task made shorter takes its pinned station along; the others are rebuilt anyway.
  const sessions = data.sessions.some(tooLong) ? data.sessions.map((s) => (tooLong(s) ? lengthOf(s, after.estimatedMinutes) : s)) : data.sessions;
  const next: NocturneData = { ...data, sessions, tasks: data.tasks.map((t) => (t.id === id ? after : t)) };
  if (!affectsPlan(before, after)) return { data: alignDeadlines(next, serviceDate(now)), change: null };
  return replan(next, "task-change", now);
}

/** The whole task is finished; a repeating one stops repeating. */
export function finishTask(data: NocturneData, id: string, now: Date): OpResult {
  const t = data.tasks.find((x) => x.id === id);
  if (!t || t.status === "archived" || t.status === "done") return { data, change: null };
  // Completing the task that's running closes its station as well.
  const running = activeSession(data.sessions)?.taskId === id;
  if (running && !t.recurrence) return engine.finishEarly(data, now, true);
  const closed = running ? engine.finishEarly(data, now, true) : null;
  const at = iso(now);
  const from = closed?.data ?? data;
  const tasks = from.tasks.map((x) => (x.id === id ? { ...x, status: "done" as const, remainingMinutes: 0, completedAt: at, updatedAt: at } : x));
  const result = replan({ ...from, tasks }, "task-change", now);
  return { data: result.data, change: closed?.change ?? result.change };
}

/** What a task reopened with nothing left on it gets, until the traveller says otherwise. */
const REOPENED_MINUTES = 30;

/** Put a finished task back: with its whole length when it repeats, otherwise with a bit of time to finish it. */
export function reopenTask(data: NocturneData, id: string, now: Date): OpResult {
  const t = data.tasks.find((x) => x.id === id);
  if (!t || t.status !== "done") return { data, change: null };
  const remaining = t.recurrence ? t.estimatedMinutes : Math.min(t.estimatedMinutes, Math.max(t.remainingMinutes, REOPENED_MINUTES));
  const open: Task = { ...t, status: statusFor(t), remainingMinutes: remaining, completedAt: null, updatedAt: iso(now) };
  return replan({ ...data, tasks: data.tasks.map((x) => (x.id === id ? open : x)) }, "task-change", now);
}

// ---------------------------------------------------------------------------
// Steps (a checklist inside a task; no effect on minutes or the route)
// ---------------------------------------------------------------------------

function editSteps(data: NocturneData, taskId: string, now: Date, fn: (steps: Step[]) => Step[]): NocturneData {
  const task = data.tasks.find((t) => t.id === taskId);
  if (!task || task.status === "archived") return data;
  const before = task.steps ?? [];
  const steps = fn(before);
  if (steps === before) return data;
  // An emptied list is kept as [] so the cloud row is cleared, not left as it was.
  return { ...data, tasks: data.tasks.map((t) => (t.id === taskId ? { ...t, steps, updatedAt: iso(now) } : t)) };
}

const patchStep = (steps: Step[], id: string, patch: (s: Step) => Partial<Step>) =>
  steps.some((s) => s.id === id) ? steps.map((s) => (s.id === id ? { ...s, ...patch(s) } : s)) : steps;

export function addStep(data: NocturneData, taskId: string, title: string, now: Date): NocturneData {
  const name = title.trim();
  return name ? editSteps(data, taskId, now, (steps) => [...steps, { id: newId(), title: name, done: false }]) : data;
}

export function toggleStep(data: NocturneData, taskId: string, stepId: string, now: Date): NocturneData {
  return editSteps(data, taskId, now, (steps) => patchStep(steps, stepId, (s) => ({ done: !s.done })));
}

/** Rename a step; an empty name leaves it as it was. */
export function renameStep(data: NocturneData, taskId: string, stepId: string, title: string, now: Date): NocturneData {
  const name = title.trim();
  return name ? editSteps(data, taskId, now, (steps) => patchStep(steps, stepId, () => ({ title: name }))) : data;
}

export function removeStep(data: NocturneData, taskId: string, stepId: string, now: Date): NocturneData {
  return editSteps(data, taskId, now, (steps) => (steps.some((s) => s.id === stepId) ? steps.filter((s) => s.id !== stepId) : steps));
}

/** Progress done outside Nocturne (partial completion). */
export function logTaskProgress(data: NocturneData, id: string, minutes: number, now: Date): OpResult {
  const t = data.tasks.find((x) => x.id === id);
  if (!t) return { data, change: null };
  return editTask(data, id, { remainingMinutes: Math.max(0, t.remainingMinutes - minutes) }, now);
}

/**
 * Why a station can't be moved to a clock time, or null when it can:
 * `invalid` (not a complete HH:MM), `past` (already gone tonight),
 * `outside` (not inside Service Time), `overlap` (on top of a locked or
 * running station).
 */
export type MoveProblem = "invalid" | "past" | "outside" | "overlap";

/** Service-day minutes for a clock time: times before 04:00 belong to the same night. */
function nightMinutes(hhmm: string): number {
  const m = parseHM(hhmm);
  return m < DAY_START_MINUTES ? m + 1440 : m;
}

export function moveProblem(data: NocturneData, id: string, hhmm: string, now: Date): MoveProblem | null {
  const s = data.sessions.find((x) => x.id === id);
  if (!s || s.status !== "planned" || !isHM(hhmm)) return "invalid";
  const start = nightMinutes(hhmm);
  const end = start + s.plannedMinutes;
  const today = serviceDate(now);
  const nowMin = minutesFrom(s.date, now);
  if (s.date < today || (s.date === today && start < Math.floor(nowMin))) return "past";
  if (!availabilityForDate(data.windows, s.date).some((w) => w.start <= start && end <= w.end)) return "outside";
  const busy = data.sessions
    .filter((x) => x.id !== id && x.date === s.date && (x.status === "active" || (x.status === "planned" && x.locked)))
    .map((x) => (x.status === "active" ? { start: nowMin, end: nowMin + remainingSeconds(x, now) / 60 } : spanOf(x)));
  if (busy.some((b) => start < b.end && b.start < end)) return "overlap";
  return null;
}

/** Pin a station to a clock time (it becomes locked), or say why it can't go there. */
export function moveStation(data: NocturneData, id: string, hhmm: string, now: Date): OpResult & { problem: MoveProblem | null } {
  const problem = moveProblem(data, id, hhmm, now);
  if (problem) return { data, change: null, problem };
  const s = data.sessions.find((x) => x.id === id)!;
  const start = atMinutes(s.date, nightMinutes(hhmm));
  const end = new Date(start.getTime() + s.plannedMinutes * 60_000);
  const sessions = data.sessions.map((x) => (x.id === id ? { ...x, plannedStart: iso(start), plannedEnd: iso(end), locked: true } : x));
  const moved = { ...data, sessions: renumberDay(sessions, s.date) };
  return { ...replan(moved, "edit", now, { mode: "retime" }), problem: null };
}

/** Make a station on the route longer or shorter, within what its task still needs. */
export function resizeStation(data: NocturneData, id: string, delta: number, now: Date): OpResult {
  const s = data.sessions.find((x) => x.id === id);
  const task = data.tasks.find((t) => t.id === s?.taskId);
  if (!s || !task || s.status !== "planned") return { data, change: null };
  const others = data.sessions
    .filter((x) => x.taskId === task.id && x.id !== id && (x.status === "planned" || x.status === "active") && x.date === s.date)
    .reduce((a, x) => a + x.workMinutes, 0);
  const left = (task.recurrence ? task.estimatedMinutes * 2 : task.remainingMinutes) - others;
  const minutes = Math.max(Math.min(10, left), Math.min(left, s.plannedMinutes + delta));
  if (minutes <= 0 || minutes === s.plannedMinutes) return { data, change: null };
  const sessions = data.sessions.map((x) => (x.id === id ? lengthOf(x, minutes) : x));
  return replan({ ...data, sessions }, "edit", now, { mode: "retime" });
}
