/**
 * Journey engine: pure state transitions for a night of focus.
 *
 *   boarding → cabin ⇄ stop → … → paused (between Service windows) → final
 *
 * Every transition takes the full dataset and returns a new one plus an
 * optional RouteChange explanation. The UI layer only renders and persists.
 */
import { newId } from "./ids";
import { schedulingProfile } from "./learning";
import { planToday, type PlanTodayOptions } from "./planner";
import { availabilityForDate, breakAfter, stopsOf } from "./availability";
import { activeSession, creditedOn, elapsedSeconds, remainingSeconds, routeOf, sessionsOn, spanOf, upcomingOn } from "./sessions";
import { boardingDetails } from "./stations";
import { serviceDate, serviceMinutes } from "./time";
import type {
  AmbienceId,
  CarriageId,
  FocusLevel,
  Journey,
  NocturneData,
  ReplanReason,
  RouteChange,
  SessionEnd,
  StudySession,
  Task,
  Ticket,
} from "./types";

export const CARRIAGE_AMBIENCE: Record<CarriageId, AmbienceId> = {
  quiet: "quiet-cabin",
  rain: "rain-window",
  tunnel: "tunnel",
  moon: "night-rail",
};

/** Minimum Station Stop, so arrival never feels like a hard cut. */
export const MIN_STOP_MINUTES = 3;
export const LOW_FOCUS_STOP_MINUTES = 10;
/** A station this long past its departure is not about to leave: the route is timed again from now. */
export const STALE_MINUTES = 10;
/** A station that ran for less than this never really started. */
const MIN_RIDE_SECONDS = 60;

export interface EngineResult {
  data: NocturneData;
  change: RouteChange | null;
}

const iso = (d: Date) => d.toISOString();

export function journeyFor(data: NocturneData, date: string): Journey | undefined {
  return data.journeys.find((j) => j.date === date);
}

function replaceJourney(data: NocturneData, j: Journey): NocturneData {
  const exists = data.journeys.some((x) => x.id === j.id);
  return { ...data, journeys: exists ? data.journeys.map((x) => (x.id === j.id ? j : x)) : [...data.journeys, j] };
}

function replaceSession(sessions: StudySession[], s: StudySession): StudySession[] {
  return sessions.map((x) => (x.id === s.id ? s : x));
}

function replaceTask(tasks: Task[], t: Task): Task[] {
  return tasks.map((x) => (x.id === t.id ? t : x));
}

function withChange(j: Journey, change: RouteChange | null): Journey {
  if (!change) return j;
  return { ...j, routeChanges: j.routeChanges + 1, changeLog: [...j.changeLog, change] };
}

function replanToday(
  data: NocturneData,
  opts: Omit<PlanTodayOptions, "focus"> & { focus?: FocusLevel },
  focusFallback: FocusLevel,
): { data: NocturneData; change: RouteChange | null; deferred: { taskId: string; minutes: number }[] } {
  // A focus given here was just reported; otherwise fatigue counts from the last report.
  const lastMark = journeyFor(data, serviceDate(opts.now))?.focusLog.at(-1)?.at;
  const focusSince = opts.focusSince ?? (opts.focus ? opts.now : lastMark ? new Date(lastMark) : undefined);
  const result = planToday(
    {
      tasks: data.tasks,
      windows: data.windows,
      sessions: data.sessions,
      userId: data.profile.id,
      focusProfile: schedulingProfile(data, opts.now),
      stops: stopsOf(data.profile),
    },
    { ...opts, focus: opts.focus ?? focusFallback, focusSince },
  );
  return { data: { ...data, sessions: result.sessions }, change: result.change, deferred: result.deferred };
}

/**
 * Apply credited work to a task. Only an explicit "whole task complete"
 * closes it: when the estimate simply runs out, the task waits at zero for
 * the traveller to confirm it is finished (estimates are often optimistic).
 */
function creditTask(tasks: Task[], taskId: string, minutes: number, now: Date, completeAll = false): Task[] {
  const t = tasks.find((x) => x.id === taskId);
  if (!t) return tasks;
  if (t.recurrence) return replaceTask(tasks, { ...t, updatedAt: iso(now) });
  const remaining = completeAll ? 0 : Math.max(0, Math.round(t.remainingMinutes - minutes));
  return replaceTask(tasks, {
    ...t,
    remainingMinutes: remaining,
    status: completeAll ? "done" : t.status,
    completedAt: completeAll ? iso(now) : t.completedAt,
    updatedAt: iso(now),
  });
}

/** Tasks whose planned time is used up but which the traveller hasn't closed. */
export function awaitingConfirmation(t: Task): boolean {
  return t.status === "active" && !t.recurrence && t.estimatedMinutes > 0 && t.remainingMinutes <= 0;
}

/** The Service window containing `now`, in service-day minutes. */
function windowAt(data: NocturneData, now: Date): { start: number; end: number } | undefined {
  const date = serviceDate(now);
  const nowMin = serviceMinutes(now, date);
  return availabilityForDate(data.windows, date).find((w) => w.start <= nowMin + 0.5 && nowMin < w.end);
}

function routeTotals(sessions: StudySession[], date: string) {
  const route = routeOf(sessions, date);
  const planned = route.reduce((sum, s) => sum + s.plannedMinutes, 0);
  return {
    stations: route.length,
    planned,
    departure: route[0]?.plannedStart ?? null,
    arrival: route.length ? route[route.length - 1].plannedEnd : null,
  };
}

/** A station that was left again at once: back on the route as if it had not been opened. */
function unstarted(s: StudySession): StudySession {
  return { ...s, status: "planned", actualStart: null, resumedAt: null, elapsedSeconds: 0, focusBefore: null };
}

/** Create (or return) tonight's journey record in the boarding phase. */
export function ensureJourney(data: NocturneData, now: Date, carriage: CarriageId): { data: NocturneData; journey: Journey } {
  const date = serviceDate(now);
  const existing = journeyFor(data, date);
  if (existing) return { data, journey: existing };
  const totals = routeTotals(data.sessions, date);
  const details = boardingDetails(date);
  const journey: Journey = {
    id: newId(),
    userId: data.profile.id,
    date,
    phase: "boarding",
    ...details,
    plannedMinutes: totals.planned,
    focusedMinutes: 0,
    stationsPlanned: totals.stations,
    stationsCompleted: 0,
    routeChanges: 0,
    selectedCarriage: carriage,
    selectedAmbience: CARRIAGE_AMBIENCE[carriage],
    plannedDeparture: totals.departure,
    plannedArrival: totals.arrival,
    startedAt: null,
    completedAt: null,
    stopEndsAt: null,
    focus: "steady",
    focusLog: [],
    changeLog: [],
  };
  return { data: replaceJourney(data, journey), journey };
}

/**
 * Start a station now. Inside Service Time it never runs past the end of the
 * window: a station that would overrun is shortened and the rest of its work
 * returns to the planner.
 */
function startStation(data: NocturneData, s: StudySession, now: Date, focus: FocusLevel): StudySession[] {
  let planned = s.plannedMinutes;
  let work = s.workMinutes;
  const w = windowAt(data, now);
  if (w) {
    const room = Math.floor(w.end - serviceMinutes(now, serviceDate(now)));
    if (room >= 5 && room < planned) {
      work = Math.max(1, Math.round((work * room) / planned));
      planned = room;
    }
  }
  const end = new Date(now.getTime() + planned * 60_000);
  return replaceSession(data.sessions, {
    ...s,
    plannedMinutes: planned,
    workMinutes: work,
    status: "active",
    actualStart: s.actualStart ?? iso(now),
    resumedAt: iso(now),
    plannedStart: iso(now),
    plannedEnd: iso(end),
    focusBefore: s.focusBefore ?? focus,
  });
}

/**
 * Board: record focus + carriage, rebuild the route from now for the reported
 * focus, and depart immediately with the first station.
 */
export function board(
  data: NocturneData,
  args: { focus: FocusLevel; carriage: CarriageId },
  now: Date,
): EngineResult {
  // Only one station runs at a time: boarding again (a second tab or device) is a no-op.
  if (activeSession(data.sessions)) return { data, change: null };
  const date = serviceDate(now);
  const ensured = ensureJourney(data, now, args.carriage);
  let next = ensured.data;
  let journey = ensured.journey;
  // The route may have been timed again while it waited: lateness counts from the first departure.
  const firstPlanned = upcomingOn(next.sessions, date)[0];
  const due = (!journey.startedAt && journey.plannedDeparture) || firstPlanned?.plannedStart;
  const late = due ? now.getTime() - new Date(due).getTime() >= 10 * 60_000 : false;
  const before = routeTotals(next.sessions, date);
  const reason: ReplanReason = late ? "late-start" : "boarding";

  // A steady traveller keeps the route as planned (and any manual edits);
  // a Low or Sharp signal re-sorts the stations that have not started.
  const hasRoute = upcomingOn(next.sessions, date).length > 0;
  const mode = hasRoute && args.focus === "steady" ? "retime" : "reoptimize";
  const planned = replanToday(next, { now, mode, reason, focus: args.focus, scope: hasRoute ? "tonight" : "all" }, args.focus);
  next = planned.data;
  const first = upcomingOn(next.sessions, date)[0];
  const change = planned.change;
  // Nothing fits any more tonight: there is no train to board.
  if (!first) return { data: { ...data, sessions: next.sessions }, change };
  // Inside Service Time the train leaves at once. Before it opens, the
  // traveller waits on the platform until departure (or leaves early).
  const departNow = !!windowAt(next, now) || new Date(first.plannedStart).getTime() - now.getTime() <= 60_000;
  if (departNow) {
    next = { ...next, sessions: startStation(next, first, now, args.focus) };
    next = replanToday(next, { now, mode: "retime", reason: "depart" }, args.focus).data;
  }
  const wait = !departNow ? (new Date(first.plannedStart).getTime() - now.getTime()) / 60_000 : 0;

  const totals = routeTotals(next.sessions, date);
  journey = {
    ...journey,
    phase: departNow ? "cabin" : wait > 30 ? "paused" : "stop",
    selectedCarriage: args.carriage,
    selectedAmbience: CARRIAGE_AMBIENCE[args.carriage],
    focus: args.focus,
    focusLog: [...journey.focusLog, { at: iso(now), level: args.focus }],
    startedAt: journey.startedAt ?? iso(now),
    // The first boarding fixes the planned figures the night is measured against.
    plannedMinutes: journey.startedAt ? journey.plannedMinutes : totals.planned,
    stationsPlanned: journey.startedAt ? journey.stationsPlanned : totals.stations,
    plannedDeparture: journey.startedAt ? journey.plannedDeparture : (journey.plannedDeparture ?? totals.departure),
    plannedArrival: journey.startedAt ? journey.plannedArrival : (journey.plannedArrival ?? onTimeArrival(before, journey.plannedDeparture)),
    stopEndsAt: !departNow ? first.plannedStart : null,
  };
  journey = withChange(journey, change);
  return { data: replaceJourney(next, journey), change };
}

/** When the route would have arrived had it left at `departure` instead of being timed again. */
function onTimeArrival(route: { departure: string | null; arrival: string | null }, departure: string | null): string | null {
  if (!route.arrival || !route.departure || !departure) return route.arrival;
  const late = Math.max(0, new Date(route.departure).getTime() - new Date(departure).getTime());
  return iso(new Date(new Date(route.arrival).getTime() - late));
}

/** Where the traveller goes after a station closes. */
function afterStation(data: NocturneData, journey: Journey, now: Date, stopMinutes?: number): Journey {
  const date = journey.date;
  const next = upcomingOn(data.sessions, date)[0];
  if (!next) return { ...journey, phase: "final", stopEndsAt: null };
  const gap = (new Date(next.plannedStart).getTime() - now.getTime()) / 60_000;
  // A long gap means the next Service window has not opened yet.
  if (gap > 30) return { ...journey, phase: "paused", stopEndsAt: next.plannedStart };
  // A pinned station keeps its time, so a longer stop gives way to it.
  const minutes = Math.max(next.locked ? 0 : (stopMinutes ?? 0), MIN_STOP_MINUTES, Math.round(gap));
  return { ...journey, phase: "stop", stopEndsAt: iso(new Date(now.getTime() + minutes * 60_000)) };
}

function closeActive(
  data: NocturneData,
  now: Date,
  kind: "complete" | "early" | "early-all" | "partial",
  endedBy?: SessionEnd,
): { data: NocturneData; closed: StudySession | null } {
  const active = activeSession(data.sessions);
  if (!active) return { data, closed: null };
  const rawSec = elapsedSeconds(active, now);
  const focusedSec = kind === "complete" ? Math.min(rawSec, active.plannedMinutes * 60) : rawSec;
  const focused = Math.round(focusedSec / 60);
  const owner = data.tasks.find((t) => t.id === active.taskId);
  // Never more than the task still needs (progress may have been logged meanwhile).
  const cap = owner && !owner.recurrence ? owner.remainingMinutes : Infinity;
  let credited: number;
  switch (kind) {
    case "complete":
    case "early":
      credited = Math.min(cap, active.workMinutes);
      break;
    case "early-all":
      credited = !owner
        ? active.workMinutes
        : owner.recurrence
          ? Math.max(active.workMinutes, owner.estimatedMinutes - creditedOn(data.sessions, owner.id, active.date))
          : owner.remainingMinutes;
      break;
    case "partial":
      credited = Math.min(cap, active.workMinutes, Math.round((active.workMinutes * focusedSec) / Math.max(60, active.plannedMinutes * 60)));
      break;
  }
  const closed: StudySession = {
    ...active,
    status: kind === "partial" ? "partial" : "done",
    endedBy: endedBy ?? (kind === "partial" ? "low-focus" : kind),
    completedMinutes: focused,
    creditedMinutes: credited,
    elapsedSeconds: Math.round(focusedSec),
    resumedAt: null,
    actualEnd: iso(now),
    plannedEnd: iso(now),
    plannedMinutes: Math.max(1, focused),
  };
  const tasks = creditTask(data.tasks, active.taskId, credited, now, kind === "early-all");
  let sessions = replaceSession(data.sessions, closed);
  // A task finished outright (for good, or for tonight when it repeats) leaves the rest of the line.
  if (kind === "early-all") sessions = sessions.filter((s) => !(s.taskId === active.taskId && s.status === "planned" && s.date >= active.date));
  const journey = journeyFor(data, active.date);
  let next: NocturneData = { ...data, tasks, sessions };
  if (journey) {
    const route = sessionsOn(sessions, active.date);
    next = replaceJourney(next, {
      ...journey,
      focusedMinutes: route.reduce((sum, s) => sum + (s.status === "done" || s.status === "partial" ? s.completedMinutes : 0), 0),
      stationsCompleted: route.filter((s) => s.status === "done").length,
    });
  }
  return { data: next, closed };
}

/**
 * The station's time ran out: arrive and step onto the platform. If the app
 * was closed, the station closes at the moment it was due, not when noticed.
 */
export function arrive(data: NocturneData, now: Date): EngineResult {
  const active = activeSession(data.sessions);
  if (!active) return { data, change: null };
  const overrun = elapsedSeconds(active, now) - active.plannedMinutes * 60;
  const due = overrun > 0 ? new Date(now.getTime() - overrun * 1000) : now;
  const { data: closedData, closed } = closeActive(data, due, "complete");
  if (!closed) return { data, change: null };
  const journey = journeyFor(closedData, closed.date);
  if (!journey) return { data: closedData, change: null };
  return { data: replaceJourney(closedData, afterStation(closedData, journey, due)), change: null };
}

/**
 * Close anything left open on earlier days (the app was closed mid-journey):
 * running stations are banked as partial, journeys move to Final Station and
 * every night that was ridden gets its ticket, however it ended.
 */
export function settleStale(data: NocturneData, now: Date): NocturneData {
  const today = serviceDate(now);
  let next = data;
  const stale = data.sessions.filter((s) => s.status === "active" && s.date < today);
  for (const s of stale) {
    const end = new Date(Math.min(now.getTime(), new Date(s.plannedEnd).getTime()));
    const focusedSec = Math.min(elapsedSeconds(s, end), s.plannedMinutes * 60);
    if (focusedSec < MIN_RIDE_SECONDS) {
      next = { ...next, sessions: replaceSession(next.sessions, unstarted(s)) };
      continue;
    }
    const owner = next.tasks.find((t) => t.id === s.taskId);
    const ridden = Math.round((s.workMinutes * focusedSec) / Math.max(60, s.plannedMinutes * 60));
    const credited = owner && !owner.recurrence ? Math.min(owner.remainingMinutes, ridden) : ridden;
    next = {
      ...next,
      tasks: creditTask(next.tasks, s.taskId, credited, now),
      sessions: replaceSession(next.sessions, {
        ...s,
        status: credited >= s.workMinutes ? "done" : "partial",
        completedMinutes: Math.round(focusedSec / 60),
        creditedMinutes: credited,
        elapsedSeconds: Math.round(focusedSec),
        resumedAt: null,
        actualEnd: iso(end),
        endedBy: credited >= s.workMinutes ? "complete" : "ended",
      }),
    };
  }
  const openJourneys = next.journeys.filter((j) => j.date < today && j.phase !== "final" && j.startedAt);
  for (const j of openJourneys) {
    next = { ...next, sessions: leaveBehind(next.sessions, j.date) };
    const day = sessionsOn(next.sessions, j.date).filter((s) => s.status === "done" || s.status === "partial");
    next = replaceJourney(next, {
      ...j,
      phase: "final",
      stopEndsAt: null,
      focusedMinutes: day.reduce((a, s) => a + s.completedMinutes, 0),
      stationsCompleted: day.filter((s) => s.status === "done").length,
      completedAt: j.completedAt ?? day[day.length - 1]?.actualEnd ?? j.startedAt,
    });
  }
  const printed = new Set(next.tickets.map((t) => t.journeyId));
  for (const j of next.journeys) {
    if (j.date < today && j.startedAt && j.phase === "final" && j.focusedMinutes > 0 && !printed.has(j.id)) next = issueTicket(next, j.id, now).data;
  }
  return next;
}

/** Unreached stations stay on record (hidden) so Nocturne can learn what tends to be left behind. */
function leaveBehind(sessions: StudySession[], date: string): StudySession[] {
  return sessions.map((s) =>
    s.date === date && s.status === "planned" ? { ...s, status: "skipped" as const, locked: false, endedBy: "unreached" as const } : s,
  );
}

/**
 * The journey's phase and clock, made to agree with the route after it
 * changed: nothing left means Final Station, and a stop or pause ends when
 * the next station leaves.
 */
export function settlePhase(data: NocturneData, now: Date): NocturneData {
  const j = journeyFor(data, serviceDate(now));
  if (!j?.startedAt || j.phase === "final") return data;
  const active = activeSession(data.sessions);
  if (active) return data;
  const next = upcomingOn(data.sessions, j.date)[0];
  if (!next) return replaceJourney(data, { ...j, phase: "final", stopEndsAt: null });
  if (j.phase === "boarding") return data;
  if (j.phase === "cabin") return replaceJourney(data, afterStation(data, j, now));
  const start = new Date(next.plannedStart).getTime();
  // Planned starts are rounded to five minutes; a stop ends up to that much before.
  const off = j.stopEndsAt ? Math.abs(start - new Date(j.stopEndsAt).getTime()) > 5 * 60_000 : false;
  const paused = j.phase === "paused" || (off && start - now.getTime() > 30 * 60_000);
  const ends = paused || off ? next.plannedStart : j.stopEndsAt;
  const phase = paused ? "paused" : "stop";
  if (phase === j.phase && ends === j.stopEndsAt) return data;
  return replaceJourney(data, { ...j, phase, stopEndsAt: ends });
}

/** Is the route waiting for a moment that has gone by, or that is no study time any more (another time zone)? */
function isStale(data: NocturneData, now: Date): boolean {
  const date = serviceDate(now);
  const next = upcomingOn(data.sessions, date)[0];
  if (!next) return false;
  const windows = availabilityForDate(data.windows, date);
  const { start, end } = spanOf(next);
  if (!windows.some((w) => w.start <= start + 0.5 && end - 0.5 <= w.end)) return true;
  const active = activeSession(data.sessions);
  const from = now.getTime() + (active ? remainingSeconds(active, now) * 1000 : 0);
  return from - new Date(next.plannedStart).getTime() > STALE_MINUTES * 60_000;
}

/**
 * Time the rest of the night again when its moment has passed (the app lay
 * open, a stop or pause ran on, a boarding was missed). What no longer fits
 * goes back to the planner. Returns the same data when the route is current.
 */
export function freshen(data: NocturneData, now: Date): NocturneData {
  const date = serviceDate(now);
  const existing = journeyFor(data, date);
  if (existing?.phase === "final" || !isStale(data, now)) return data;
  let next = data;
  if (!existing) {
    // Remember when the train was due, so boarding later still counts as late.
    const made = ensureJourney(data, now, data.profile.preferredCarriage);
    next = replaceJourney(made.data, { ...made.journey, plannedArrival: null });
  }
  const journey = journeyFor(next, date)!;
  const retimed = replanToday(next, { now, mode: "retime", reason: "initial" }, journey.focus);
  // When not everything fits any more, what is due tonight goes first.
  const planned = retimed.deferred.length > 0 ? replanToday(next, { now, mode: "reoptimize", reason: "initial", scope: "tonight" }, journey.focus) : retimed;
  next = planned.data;
  const active = activeSession(next.sessions);
  if (active && !active.resumedAt) {
    const end = iso(new Date(now.getTime() + remainingSeconds(active, now) * 1000));
    next = { ...next, sessions: replaceSession(next.sessions, { ...active, plannedEnd: end }) };
  }
  // Someone gone this long is not waiting on the platform: the service is paused until they are back.
  if (journey.phase === "stop") next = replaceJourney(next, { ...journey, phase: "paused" });
  return settlePhase(next, now);
}

export function finishEarly(data: NocturneData, now: Date, wholeTask: boolean): EngineResult {
  const { data: closedData, closed } = closeActive(data, now, wholeTask ? "early-all" : "early");
  if (!closed) return { data, change: null };
  const journey = journeyFor(closedData, closed.date);
  if (!journey) return { data: closedData, change: null };
  const startFrom = new Date(now.getTime() + breakAfter(closed.completedMinutes, stopsOf(closedData.profile)) * 60_000);
  const planned = replanToday(closedData, { now, mode: "retime", reason: "finish-early", startFrom }, journey.focus);
  const j = afterStation(planned.data, withChange(journey, planned.change), now);
  return { data: replaceJourney(planned.data, j), change: planned.change };
}

export function needMoreTime(data: NocturneData, now: Date, minutes: number): EngineResult {
  const active = activeSession(data.sessions);
  if (!active) return { data, change: null };
  const extended: StudySession = {
    ...active,
    plannedMinutes: active.plannedMinutes + minutes,
    extendedMinutes: active.extendedMinutes + minutes,
    plannedEnd: iso(new Date(new Date(active.plannedEnd).getTime() + minutes * 60_000)),
  };
  const next = { ...data, sessions: replaceSession(data.sessions, extended) };
  const journey = journeyFor(next, active.date);
  if (!journey) return { data: next, change: null };
  const planned = replanToday(next, { now, mode: "retime", reason: "more-time" }, journey.focus);
  return { data: replaceJourney(planned.data, withChange(journey, planned.change)), change: planned.change };
}

/**
 * Low Focus: bank what was done, hand the rest back to the planner, take a
 * longer stop and rebuild the remaining route for low focus.
 */
export function lowFocus(data: NocturneData, now: Date): EngineResult {
  const active = activeSession(data.sessions);
  if (!active) return { data, change: null };
  const ridden = elapsedSeconds(active, now) >= MIN_RIDE_SECONDS;
  const { data: closedData, closed } = ridden
    ? closeActive(data, now, "partial")
    : { data: { ...data, sessions: replaceSession(data.sessions, unstarted(active)) }, closed: null };
  const returned = closed ? Math.max(0, Math.round(active.workMinutes - closed.creditedMinutes)) : 0;
  const stopEnd = new Date(now.getTime() + LOW_FOCUS_STOP_MINUTES * 60_000);
  const planned = replanToday(
    closed ? { ...closedData, sessions: replaceSession(closedData.sessions, { ...closed, focusAfter: "low" }) } : closedData,
    {
      now,
      mode: "reoptimize",
      reason: "low-focus",
      focus: "low",
      scope: "tonight",
      startFrom: stopEnd,
      returnedWork: returned >= 5 ? { taskId: active.taskId, minutes: returned } : undefined,
    },
    "low",
  );
  const found = journeyFor(planned.data, active.date);
  if (!found) return { data: planned.data, change: planned.change };
  let journey = withChange(
    { ...found, focus: "low", focusLog: [...found.focusLog, { at: iso(now), level: "low" }] },
    planned.change,
  );
  journey = afterStation(planned.data, journey, now, LOW_FOCUS_STOP_MINUTES);
  return { data: replaceJourney(planned.data, journey), change: planned.change };
}

export function pause(data: NocturneData, now: Date): EngineResult {
  const active = activeSession(data.sessions);
  if (!active || !active.resumedAt) return { data, change: null };
  const paused = { ...active, elapsedSeconds: elapsedSeconds(active, now), resumedAt: null };
  return { data: { ...data, sessions: replaceSession(data.sessions, paused) }, change: null };
}

export function resume(data: NocturneData, now: Date): EngineResult {
  const active = activeSession(data.sessions);
  if (!active || active.resumedAt) return { data, change: null };
  const remainingMs = (active.plannedMinutes * 60 - active.elapsedSeconds) * 1000;
  const resumed: StudySession = {
    ...active,
    resumedAt: iso(now),
    plannedEnd: iso(new Date(now.getTime() + remainingMs)),
  };
  const next = { ...data, sessions: replaceSession(data.sessions, resumed) };
  const journey = journeyFor(next, active.date);
  if (!journey) return { data: next, change: null };
  const planned = replanToday(next, { now, mode: "retime", reason: "depart" }, journey.focus);
  return { data: planned.data, change: null };
}

/** Leave the platform: start the next station now and retime the rest. */
export function depart(data: NocturneData, now: Date): EngineResult {
  const date = serviceDate(now);
  const journey = journeyFor(data, date);
  if (!journey) return { data, change: null };
  // A station is already running (another tab or device departed first).
  if (activeSession(data.sessions)) return { data, change: null };
  // After a long wait the next station may not fit the evening any more.
  const window = windowAt(data, now);
  const closing = !!window && window.end - serviceMinutes(now, date) < 5;
  const current = isStale(data, now) || closing ? replanToday(data, { now, mode: "retime", reason: "depart" }, journey.focus).data : data;
  const next = upcomingOn(current.sessions, date)[0];
  if (!next) return { data: replaceJourney(current, { ...journey, phase: "final", stopEndsAt: null }), change: null };
  // That station waits for the next window, unless the traveller leaves early on purpose.
  if (closing) return { data: replaceJourney(current, afterStation(current, journey, now)), change: null };
  const started: NocturneData = { ...current, sessions: startStation(current, next, now, journey.focus) };
  const planned = replanToday(started, { now, mode: "retime", reason: "depart" }, journey.focus);
  return { data: replaceJourney(planned.data, { ...journey, phase: "cabin", stopEndsAt: null }), change: null };
}

export function extendStop(data: NocturneData, now: Date, minutes: number): EngineResult {
  const journey = journeyFor(data, serviceDate(now));
  if (!journey?.stopEndsAt) return { data, change: null };
  const end = new Date(Math.max(now.getTime(), new Date(journey.stopEndsAt).getTime()) + minutes * 60_000);
  const planned = replanToday(data, { now, mode: "retime", reason: "edit", startFrom: end }, journey.focus);
  return { data: settlePhase(replaceJourney(planned.data, { ...journey, stopEndsAt: iso(end) }), now), change: null };
}

/** Signal change at a Station Stop or before resuming service. */
export function reassessFocus(data: NocturneData, now: Date, level: FocusLevel): EngineResult {
  const journey = journeyFor(data, serviceDate(now));
  if (!journey || journey.focus === level) return { data, change: null };
  const startFrom = journey.stopEndsAt ? new Date(journey.stopEndsAt) : now;
  const planned = replanToday(data, { now, mode: "reoptimize", reason: "signal-change", focus: level, startFrom, scope: "tonight" }, level);
  const updated = withChange(
    { ...journey, focus: level, focusLog: [...journey.focusLog, { at: iso(now), level }] },
    planned.change,
  );
  return { data: settlePhase(replaceJourney(planned.data, updated), now), change: planned.change };
}

/** Resume after "Service paused": rebuild with actual progress, then depart. */
export function resumeService(data: NocturneData, now: Date, focus: FocusLevel): EngineResult {
  const journey = journeyFor(data, serviceDate(now));
  if (!journey) return { data, change: null };
  if (activeSession(data.sessions)) return { data, change: null };
  const planned = replanToday(data, { now, mode: "reoptimize", reason: "service-resume", focus, scope: "tonight" }, focus);
  const updated = withChange(
    { ...journey, focus, focusLog: [...journey.focusLog, { at: iso(now), level: focus }] },
    planned.change,
  );
  const departed = depart(replaceJourney(planned.data, updated), now);
  return { data: departed.data, change: planned.change };
}

/** Close the running station with what was ridden; one that barely started goes back on the route. */
export function bankActive(data: NocturneData, now: Date, endedBy: SessionEnd): NocturneData {
  const active = activeSession(data.sessions);
  if (!active) return data;
  if (elapsedSeconds(active, now) >= MIN_RIDE_SECONDS) return closeActive(data, now, "partial", endedBy).data;
  return { ...data, sessions: replaceSession(data.sessions, unstarted(active)) };
}

/**
 * End the night: bank any running station, and hand every station that was
 * not reached back to the planner so its work flows to later days.
 */
export function endJourney(data: NocturneData, now: Date): EngineResult {
  const date = serviceDate(now);
  let next = bankActive(data, now, "ended");
  next = { ...next, sessions: leaveBehind(next.sessions, date) };
  const journey = journeyFor(next, date);
  if (!journey) return { data: next, change: null };
  // The train stops here, now: that is its arrival, even with nothing ridden.
  return { data: replaceJourney(next, { ...journey, phase: "final", stopEndsAt: null, completedAt: journey.completedAt ?? iso(now) }), change: null };
}

export function issueTicket(data: NocturneData, journeyId: string, now: Date): { data: NocturneData; ticket: Ticket | null } {
  const existing = data.tickets.find((t) => t.journeyId === journeyId);
  if (existing) return { data, ticket: existing };
  const journey = data.journeys.find((j) => j.id === journeyId);
  if (!journey) return { data, ticket: null };
  const [, m, d] = journey.date.split("-");
  const ticket: Ticket = {
    id: newId(),
    journeyId,
    userId: data.profile.id,
    generatedAt: iso(now),
    ticketStyle: journey.selectedCarriage,
    serial: `${m}${d}`,
  };
  const completed: Journey = { ...journey, phase: "final", completedAt: journey.completedAt ?? iso(now) };
  return { data: { ...replaceJourney(data, completed), tickets: [...data.tickets, ticket] }, ticket };
}

/**
 * Remove a task from the line. A running station for it is banked first;
 * tasks with history are archived (so past tickets keep their stations),
 * others are deleted outright. Tonight's remaining route is rebuilt.
 */
export function removeTask(data: NocturneData, taskId: string, now: Date): EngineResult {
  const date = serviceDate(now);
  let next = data;
  const active = activeSession(next.sessions);
  let journey = journeyFor(next, date);
  if (active?.taskId === taskId) next = bankActive(next, now, "removed");
  // Stations a past night left behind count in its ticket, so they stay on record too.
  const onRecord = (s: StudySession) => s.status === "done" || s.status === "partial" || s.endedBy === "unreached";
  const hasHistory = next.sessions.some((s) => s.taskId === taskId && onRecord(s));
  const sessions = next.sessions.filter((s) => s.taskId !== taskId || onRecord(s));
  const tasks = hasHistory
    ? next.tasks.map((t) => (t.id === taskId ? { ...t, status: "archived" as const, updatedAt: iso(now) } : t))
    : next.tasks.filter((t) => t.id !== taskId);
  next = { ...next, tasks, sessions: hasHistory ? sessions : sessions.filter((s) => s.taskId !== taskId) };

  journey = journeyFor(next, date);
  if (journey?.phase === "final") return { data: next, change: null };
  const startFrom = journey?.phase === "stop" && journey.stopEndsAt ? new Date(journey.stopEndsAt) : undefined;
  const planned = replanToday(next, { now, mode: "reoptimize", reason: "task-change", startFrom }, journey?.focus ?? "steady");
  next = planned.data;
  const current = journeyFor(next, date);
  if (current?.startedAt && active?.taskId === taskId) {
    next = replaceJourney(next, afterStation(next, withChange(current, planned.change), now));
  } else if (current?.startedAt) {
    next = replaceJourney(next, withChange(current, planned.change));
  }
  return { data: settlePhase(next, now), change: planned.change };
}

/**
 * Everything planned is done but Service Time remains: pull upcoming work
 * forward into tonight and keep riding.
 */
export function continueService(data: NocturneData, now: Date): EngineResult & { added: boolean } {
  const date = serviceDate(now);
  const journey = journeyFor(data, date);
  if (!journey) return { data, change: null, added: false };
  const cleared = { ...data, sessions: data.sessions.filter((s) => !(s.date === date && s.endedBy === "unreached")) };
  const planned = replanToday(cleared, { now, mode: "reoptimize", reason: "optimize" }, journey.focus);
  const added = upcomingOn(planned.data.sessions, date).length > 0;
  if (!added) return { data, change: null, added: false };
  const reopened: Journey = { ...journey, phase: "stop", completedAt: null, stopEndsAt: null };
  const departed = depart(replaceJourney(planned.data, reopened), now);
  return { data: departed.data, change: null, added: true };
}

/** Minutes of Service Time left tonight after `now`. */
export function serviceLeft(data: NocturneData, now: Date): number {
  const date = serviceDate(now);
  const nowMin = serviceMinutes(now, date);
  return availabilityForDate(data.windows, date).reduce((sum, w) => sum + Math.max(0, w.end - Math.max(w.start, nowMin)), 0);
}
