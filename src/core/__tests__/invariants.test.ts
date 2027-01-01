/**
 * Random travellers living through random days. After every step, whatever two
 * screens would show at that moment must agree, and the night must make sense.
 */
import { expect, it } from "vitest";
import { worstConflict } from "../allocate";
import { arrivalForecast } from "../arrival";
import { availabilityForDate, stopsOf } from "../availability";
import { addGoal, goalStatus } from "../goal";
import * as engine from "../journey";
import * as ops from "../ops";
import { forecast } from "../planner";
import { activeSession, remainingSeconds, routeOf, spanOf, upcomingOn } from "../sessions";
import { summarizeJourney, ticketFace } from "../stats";
import { addDays, serviceDate } from "../time";
import type { Level, NocturneData } from "../types";
import { draft, evenings, only, traveller } from "./helpers";

function random(seed: number) {
  let x = (seed * 2654435761) % 4294967296 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function check(d: NocturneData, now: Date, trace: string) {
  const today = serviceDate(now);
  const say = (what: string) => `${what} after ${trace}`;
  const f = forecast({ tasks: d.tasks, windows: d.windows, sessions: d.sessions, userId: "u", stops: stopsOf(d.profile) }, now);
  const arr = arrivalForecast(f, d.tasks, today);
  const conflict = worstConflict(f);

  // Forecast, conflict and tasks.
  expect(arr.late > 0, say("late tasks exactly when a conflict is shown")).toBe(conflict !== null);
  const short = arr.arrivals.reduce((a, x) => a + x.short, 0);
  expect(Math.abs(short - (conflict?.shortfallMinutes ?? 0)), say("shortage")).toBeLessThanOrEqual(1 + arr.arrivals.length / 2);
  if (arr.neededMinutes > 0) expect(arr.availableMinutes - arr.neededMinutes >= 0, say("spare time")).toBe(conflict === null);
  for (const a of arr.arrivals) {
    const planned = a.plan.reduce((s, p) => s + p.minutes, 0);
    expect(Math.abs(planned + a.unplanned - a.task.remainingMinutes), say("planned + unplanned = remaining")).toBeLessThanOrEqual(2 + a.plan.length / 2);
    if (a.arrives && a.task.deadline && a.task.deadline >= today) expect(a.arrives <= a.task.deadline, say("arrives by the deadline")).toBe(true);
  }
  for (const line of d.lines) {
    const s = goalStatus(line, d.tasks, arr, today);
    expect(s.fraction === 1, say("a full goal is a finished one")).toBe(s.state === "done");
    if (s.state === "on-track" && s.left > 0) expect(s.finishes !== null && s.finishes <= line.targetDate!, say("on track means finishing by the day")).toBe(true);
    if (s.state === "short") expect(s.short, say("short by something")).toBeGreaterThan(0);
  }
  for (const t of d.tasks) {
    if (t.status === "done") expect(t.remainingMinutes, say("nothing left on a finished task")).toBe(0);
    expect(t.remainingMinutes >= 0 && t.remainingMinutes <= t.estimatedMinutes, say("remaining within the estimate")).toBe(true);
  }

  // Tonight.
  const open = routeOf(d.sessions, today).filter((s) => s.status === "planned" || s.status === "active");
  const windows = availabilityForDate(d.windows, today);
  open.forEach((s, i) => {
    expect(d.tasks.find((t) => t.id === s.taskId)?.status, say("only open tasks on the route")).toBe("active");
    if (i > 0) expect(s.plannedStart >= open[i - 1].plannedEnd, say("stations do not overlap")).toBe(true);
    if (s.status !== "planned") return;
    const { start, end } = spanOf(s);
    expect(windows.some((w) => w.start <= start + 0.5 && end <= w.end + 0.5), say("inside study time")).toBe(true);
    expect(Date.parse(s.plannedStart), say("not in the past")).toBeGreaterThanOrEqual(now.getTime() - (engine.STALE_MINUTES + 1) * 60_000);
  });
  expect(d.sessions.filter((s) => s.status === "active").length, say("one station at a time")).toBeLessThanOrEqual(1);
  const j = engine.journeyFor(d, today);
  if (j?.startedAt && j.phase !== "boarding") {
    const active = activeSession(d.sessions);
    const phase = active ? ["cabin"] : upcomingOn(d.sessions, today).length > 0 ? ["stop", "paused"] : ["final"];
    expect(phase, say("phase fits the route")).toContain(j.phase);
  }

  // The record.
  for (const night of d.journeys.filter((x) => x.startedAt)) {
    const s = summarizeJourney(d, night);
    for (const x of s.stations.filter((y) => y.status === "done" || y.status === "partial")) {
      const wall = (Date.parse(x.actualEnd!) - Date.parse(x.actualStart!)) / 60_000;
      expect(x.completedMinutes, say("focus within elapsed time")).toBeLessThanOrEqual(wall + 1);
    }
    const unreached = d.sessions.some((x) => x.date === night.date && x.endedBy === "unreached");
    if (unreached) expect(ticketFace(d, night).status, say("no complete route with stations left")).not.toBe("ROUTE COMPLETE");
    if (s.completionRate === 1) expect(s.stationsCompleted, say("100% is every station")).toBe(s.stationsTotal);
    if (night.date < today && s.focusedMinutes > 0) expect(d.tickets.some((t) => t.journeyId === night.id), say("a ridden night has a ticket")).toBe(true);
  }
}

it("holds for random travellers on random days", () => {
  for (let run = 1; run <= 40; run++) {
    const r = random(run);
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
    let now = new Date(2026, 8, 20 + (run % 7), 8 + (run % 12), run % 60);
    const today = () => serviceDate(now);
    let d = traveller(pick([evenings("19:00", "22:30"), evenings("22:00", "01:30"), [...evenings("17:00", "18:30"), ...evenings("19:40", "23:30")], evenings("20:00", "20:40", [1, 2, 3, 4, 5]), evenings("08:00", "23:00")]));
    let n = 0;
    const newTask = (over: Partial<ops.TaskDraft> = {}) => {
      const daily = r() < 0.15;
      return draft(`t${n++}`, daily ? 30 : pick([0, 20, 45, 60, 90, 150, 300]), {
        deadline: daily || r() < 0.2 ? null : addDays(today(), pick([-2, 0, 1, 2, 4, 9, 16])),
        recurrence: daily ? { freq: "daily" } : null,
        importance: pick([1, 2, 3, 4, 5]) as Level,
        splittable: r() < 0.85,
        minSessionMinutes: pick([15, 25]),
        lineId: d.lines.length && r() < 0.4 ? pick(d.lines).id : null,
        ...over,
      });
    };
    const steps: Record<string, () => NocturneData> = {
      add: () => ops.addTask(d, newTask(), now).data,
      add2: () => ops.addTask(d, newTask(), now).data,
      goal: () => addGoal(d, { title: "g", targetDate: addDays(today(), pick([1, 4, 12, 70])), items: [{ title: "a", minutes: 60 }, { title: "b", minutes: 90 }], review: "r" }, now, today()).data,
      edit: () => (d.tasks.length ? ops.editTask(d, pick(d.tasks).id, pick([{ estimatedMinutes: pick([0, 20, 120]) }, { deadline: pick([null, addDays(today(), 3)]) }, { recurrence: null }]), now).data : d),
      log: () => (d.tasks.length ? ops.logTaskProgress(d, pick(d.tasks).id, 30, now).data : d),
      finish: () => (d.tasks.length ? ops.finishTask(d, pick(d.tasks).id, now).data : d),
      reopen: () => (d.tasks.length ? ops.reopenTask(d, pick(d.tasks).id, now).data : d),
      remove: () => (d.tasks.length ? engine.removeTask(d, pick(d.tasks).id, now).data : d),
      dayOff: () => ops.replan({ ...d, windows: [...d.windows, only(addDays(today(), pick([0, 1])), "04:00", "04:00", "blocked")] }, "task-change", now).data,
      resize: () => (upcomingOn(d.sessions, today()).length ? ops.resizeStation(d, pick(upcomingOn(d.sessions, today())).id, pick([-10, 20]), now).data : d),
      pin: () => (upcomingOn(d.sessions, today()).length ? ops.moveStation(d, pick(upcomingOn(d.sessions, today())).id, pick(["20:00", "21:10", "00:15"]), now).data : d),
    };
    const ride: Record<string, () => NocturneData> = {
      board: () => (engine.journeyFor(d, today())?.startedAt ? d : engine.board(d, { focus: pick(["low", "steady", "sharp"] as const), carriage: "rain" }, now).data),
      board2: () => ride.board(),
      depart: () => (engine.journeyFor(d, today())?.phase === "stop" ? engine.depart(d, now).data : d),
      resumeService: () => (engine.journeyFor(d, today())?.phase === "paused" ? engine.resumeService(d, now, "steady").data : d),
      more: () => engine.needMoreTime(d, now, 30).data,
      early: () => engine.finishEarly(d, now, false).data,
      whole: () => engine.finishEarly(d, now, true).data,
      low: () => engine.lowFocus(d, now).data,
      pause: () => engine.pause(d, now).data,
      resume: () => engine.resume(d, now).data,
      extend: () => (engine.journeyFor(d, today())?.phase === "stop" ? engine.extendStop(d, now, 5).data : d),
      end: () => (engine.journeyFor(d, today())?.startedAt && r() < 0.3 ? engine.endJourney(d, now).data : d),
    };
    const trace: string[] = [];
    for (let i = 0; i < 40; i++) {
      now = new Date(now.getTime() + pick([0, 1, 5, 12, 30, 45, 100, 600]) * 60_000 + i * 1000);
      d = ops.ensureDay(d, now);
      const active = activeSession(d.sessions);
      if (active?.resumedAt && remainingSeconds(active, now) <= 0) d = ops.ensureDay(engine.arrive(d, now).data, now);
      const [name, step] = pick(Object.entries(r() < 0.5 ? steps : ride));
      d = step();
      trace.push(name);
      check(d, now, `run ${run}: ${trace.slice(-4).join(", ")} (${now.toString().slice(4, 21)})`);
      const settled = ops.ensureDay(d, now);
      expect(ops.ensureDay(settled, now), `ensureDay is done in one go (run ${run}, ${name})`).toBe(settled);
    }
  }
});
