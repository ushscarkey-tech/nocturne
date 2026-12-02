/**
 * Task operations as pure functions: data in, next data (and the route
 * change it caused) out. The app's actions and the MCP server both use
 * these, so a task added from Claude plans exactly like one added in-app.
 */
import * as engine from "./journey";
import { newId } from "./ids";
import { schedulingProfile } from "./learning";
import { planToday, renumberDay } from "./planner";
import { availabilityForDate, MIN_USEFUL_MINUTES, stopsOf } from "./availability";
import { activeSession, remainingSeconds, spanOf, upcomingOn } from "./sessions";
import { atMinutes, DAY_START_MINUTES, isHM, minutesFrom, parseHM, serviceDate } from "./time";
import type { FocusLevel, NocturneData, ReplanReason, RouteChange, Task } from "./types";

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

type ReplanOptions = { mode?: "reoptimize" | "retime"; order?: string[]; focus?: FocusLevel };

/**
 * Rebuild or retime tonight's future stations. Once the night has ended the
 * route stays as it was, unless the traveller changes their tasks or
 * Service Time while there is time left: then the line reopens if work fits.
 */
export function replan(data: NocturneData, reason: ReplanReason, now: Date, opts: ReplanOptions = {}): OpResult {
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
      focusProfile: schedulingProfile(data, now),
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
  return { data: next, change: result.change };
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

/** Settle stale journeys and make sure tonight has a route. */
export function ensureDay(data: NocturneData, now: Date): NocturneData {
  const today = serviceDate(now);
  let next = engine.settleStale(data, now);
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
    next = { ...next, sessions: planned.sessions };
  }
  return next;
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
  const next: NocturneData = { ...data, tasks: [...data.tasks, task] };
  if (task.status !== "active") return { data: next, change: null, task };
  return { ...replan(next, "task-change", now), task };
}

export function editTask(data: NocturneData, id: string, patch: TaskPatch, now: Date): OpResult {
  const before = data.tasks.find((t) => t.id === id);
  if (!before) return { data, change: null };
  const merged = { ...before, ...patch };
  // Keep completed work when the estimate changes.
  if (patch.estimatedMinutes !== undefined && patch.remainingMinutes === undefined && !before.recurrence) {
    const done = before.estimatedMinutes - before.remainingMinutes;
    merged.remainingMinutes = Math.max(0, patch.estimatedMinutes - done);
  }
  if (merged.status !== "done") merged.status = statusFor(merged);
  if (merged.status === "active" && merged.remainingMinutes <= 0 && !merged.recurrence) {
    merged.status = "done";
    merged.completedAt = iso(now);
  }
  const after: Task = { ...merged, title: merged.title.trim(), updatedAt: iso(now) };
  const next: NocturneData = { ...data, tasks: data.tasks.map((t) => (t.id === id ? after : t)) };
  if (!affectsPlan(before, after)) return { data: next, change: null };
  return replan(next, "task-change", now);
}

export function finishTask(data: NocturneData, id: string, now: Date): OpResult {
  // Completing the task that's running closes its station as well.
  if (activeSession(data.sessions)?.taskId === id) return engine.finishEarly(data, now, true);
  const at = iso(now);
  const tasks = data.tasks.map((t) => (t.id === id ? { ...t, status: "done" as const, remainingMinutes: 0, completedAt: at, updatedAt: at } : t));
  return replan({ ...data, tasks }, "task-change", now);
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
