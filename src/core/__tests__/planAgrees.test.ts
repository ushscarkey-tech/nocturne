import { describe, expect, it } from "vitest";
import { worstConflict } from "../allocate";
import { arrivalForecast } from "../arrival";
import { stopsOf } from "../availability";
import { addGoal, goalStatus } from "../goal";
import { board, lowFocus } from "../journey";
import { groupTasks } from "../lists";
import * as ops from "../ops";
import { forecast } from "../planner";
import { applyRescue, rescuePlan } from "../rescue";
import { diffRoutes } from "../routeDiff";
import { upcomingOn } from "../sessions";
import { addDays, minutesFrom } from "../time";
import type { NocturneData } from "../types";
import { add, at, byTitle, evenings, only, TODAY, traveller } from "./helpers";

const look = (d: NocturneData, now = at(13)) => {
  const f = forecast({ tasks: d.tasks, windows: d.windows, sessions: d.sessions, userId: "u", stops: stopsOf(d.profile) }, now);
  return { f, arr: arrivalForecast(f, d.tasks, TODAY), conflict: worstConflict(f) };
};
const shortSum = (d: NocturneData, now = at(13)) => look(d, now).arr.arrivals.reduce((a, x) => a + x.short, 0);
const day = (n: number) => addDays(TODAY, n);

describe("the conflict notice and the arrival forecast name the same minutes", () => {
  it("a daily task on a day off is not a conflict", () => {
    // Every other evening off: the daily half hour can't happen then, and nothing else is missed.
    let d = traveller([...evenings("19:00", "20:00"), only(day(1), "04:00", "04:00", "blocked"), only(day(2), "04:00", "04:00", "blocked")]);
    d = add(d, "vocab", 30, { deadline: null, recurrence: { freq: "daily" }, minSessionMinutes: 15 });
    d = add(d, "essay", 60, { deadline: day(3) });
    const { arr, conflict } = look(d);
    expect(arr.late).toBe(0);
    expect(conflict).toBeNull();
    expect(arr.availableMinutes).toBeGreaterThanOrEqual(arr.neededMinutes);
  });

  it("the shortage equals what the tasks are short, and needed − available", () => {
    let d = traveller(evenings("20:00", "21:30"));
    for (const [t, m] of [["a", 200], ["b", 160], ["c", 240]] as const) d = add(d, t, m, { deadline: day(2) });
    const { arr, conflict } = look(d);
    expect(conflict!.shortfallMinutes).toBeGreaterThan(0);
    expect(shortSum(d)).toBe(conflict!.shortfallMinutes);
    expect(arr.neededMinutes - arr.availableMinutes).toBe(conflict!.shortfallMinutes);
  });

  it("nothing 'does not fit' while time stands empty before the deadline", () => {
    // 75 usable minutes an evening: a 60-minute station, and 15 that only fit onto it.
    const d = add(traveller(evenings("20:00", "21:25")), "essay", 300, { deadline: day(2) });
    const { f, conflict } = look(d);
    expect(conflict!.shortfallMinutes).toBeGreaterThan(0);
    for (const x of f.days.slice(1, 3)) expect(x.load).toBe(x.capacity);
  });

  it("with everything on time there is never negative spare, tonight's route included", () => {
    let d = traveller(evenings("19:00", "22:00"));
    d = add(d, "tonight", 150, { deadline: TODAY });
    const { arr } = look(d);
    expect(arr).toMatchObject({ onTime: 1, late: 0 });
    expect(arr.availableMinutes).toBeGreaterThanOrEqual(arr.neededMinutes);
  });

  it("overdue work that has a day is overdue, not 'late with 0 minutes missing'", () => {
    let d = traveller(evenings("19:00", "22:00"));
    d = add(d, "old", 120, { deadline: day(-2) });
    const { arr, conflict } = look(d);
    expect(conflict).toBeNull();
    expect(arr).toMatchObject({ onTime: 0, late: 0, overdue: 1 });
    expect(arr.arrivals[0]).toMatchObject({ short: 0, slackDays: null, arrives: TODAY });
  });

  it("a deadline months away with plenty of time is not a conflict", () => {
    let d = traveller(evenings("19:00", "20:00"));
    d = add(d, "thesis", 4200, { deadline: day(100) });
    expect(look(d).conflict).toBeNull();
    expect(look(d).arr).toMatchObject({ onTime: 1, late: 0 });
  });

  it("does not name a finish day while part of the work has no day", () => {
    let d = traveller(evenings("19:00", "20:00"));
    d = add(d, "book", 900, { deadline: null });
    const a = look(d).arr.arrivals[0];
    const planned = a.plan.reduce((s, p) => s + p.minutes, 0);
    expect(planned).toBeLessThan(900);
    expect(a.arrives).toBeNull();
    expect(planned + a.unplanned).toBe(900);
  });

  it("progress logged while its station runs leaves plan and remaining equal", () => {
    let d = traveller(evenings("13:00", "22:00"));
    d = add(d, "essay", 120, { deadline: TODAY });
    d = board(d, { focus: "steady", carriage: "rain" }, at(13)).data;
    d = ops.logTaskProgress(d, byTitle(d, "essay").id, 90, at(13, 10)).data;
    const a = look(d, at(13, 10)).arr.arrivals[0];
    expect(a.task.remainingMinutes).toBe(30);
    expect(a.plan.reduce((s, p) => s + p.minutes, 0)).toBe(30);
  });
});

describe("a goal says what the plan says", () => {
  const goalOf = (d: NocturneData) => goalStatus(d.lines[0], d.tasks, look(d).arr, TODAY);
  const withGoal = (target: string | null, items = [{ title: "ch1", minutes: 60 }]) =>
    addGoal(traveller(evenings("19:00", "21:00")), { title: "midterm", targetDate: target, items, review: null }, at(13), TODAY).data;

  it("work added without a deadline, or with a later one, is due before the goal", () => {
    let d = withGoal(day(5));
    const lineId = d.lines[0].id;
    d = add(d, "someday", 60, { lineId, deadline: null });
    d = add(d, "after", 60, { lineId, deadline: day(9) });
    d = ops.editTask(d, byTitle(d, "ch1").id, { deadline: null }, at(13)).data;
    expect(d.tasks.map((t) => t.deadline)).toEqual([day(4), day(4), day(4)]);
    const s = goalOf(d);
    expect(s.state).toBe("on-track");
    expect(s.finishes! <= day(5)).toBe(true);
  });

  it("is short by what has no day before it, never 'short' by nothing", () => {
    const d = withGoal(day(2), Array.from({ length: 8 }, (_, i) => ({ title: `c${i}`, minutes: 60 })));
    const s = goalOf(d);
    expect(s.state).toBe("short");
    expect(s.short).toBe(look(d).conflict!.shortfallMinutes);
    expect(s.finishes).toBeNull();
    // Overdue but planned before the day: that is on track, not "short by 0".
    let late = withGoal(day(5));
    late = { ...late, tasks: late.tasks.map((t) => ({ ...t, deadline: day(-1) })) };
    expect(goalOf(late)).toMatchObject({ state: "on-track", short: 0 });
  });

  it("is not 100% while a task waits to be confirmed or has no estimate", () => {
    let d = withGoal(day(5));
    d = add(d, "no idea", 0, { lineId: d.lines[0].id, deadline: null });
    d = { ...d, tasks: d.tasks.map((t) => ({ ...t, remainingMinutes: 0 })) };
    const s = goalOf(d);
    expect(s.state).not.toBe("done");
    expect(Math.round(s.fraction * 100)).toBeLessThan(100);
    expect(s).toMatchObject({ waiting: 1, unestimated: 1, left: 0 });
  });
});

describe("rescue", () => {
  const packed = () => {
    let d = traveller(evenings("20:00", "22:00"));
    for (const [t, m] of [["math", 240], ["physics", 200], ["english", 180]] as const) d = add(d, t, m, { deadline: day(4) });
    return d;
  };

  it("names the shortage on screen, and its parts add up to it", () => {
    const d = packed();
    const plan = rescuePlan(d, at(13))!;
    expect(plan.shortfall).toBe(look(d).conflict!.shortfallMinutes);
    expect(plan.replan + plan.steps.reduce((a, s) => a + s.gain, 0) + plan.left).toBe(plan.shortfall);
  });

  it("is offered whenever a conflict is shown, mid-ride too, and delivers what it promises", () => {
    // Tonight's stations are skipped: the route on screen is short, a fresh plan would not be.
    let d = traveller([only(TODAY, "13:00", "18:00"), only(day(1), "19:00", "19:30")]);
    d = add(d, "essay", 120, { deadline: day(1) });
    d = { ...d, sessions: [] };
    expect(look(d).conflict).not.toBeNull();
    const plan = rescuePlan(d, at(13))!;
    expect(plan).toMatchObject({ steps: [], left: 0 });
    expect(look(applyRescue(d, plan.steps, at(13)).data).conflict).toBeNull();
  });

  it("what it says is left is what is left after applying it", () => {
    for (let n = 0; n < 24; n++) {
      let d = traveller([only(TODAY, "13:00", n % 2 ? "15:00" : "16:10"), ...evenings("22:00", "23:30", [0, 1])]);
      for (let i = 0; i < 6 + (n % 5); i++)
        d = add(d, `t${i}`, 45 + ((i * 25 + n * 15) % 70), { deadline: day((i + n) % 3), importance: i % 2 ? 5 : 3, splittable: (i + n) % 4 !== 0 });
      d = board(d, { focus: n % 3 ? "low" : "steady", carriage: "rain" }, at(13)).data;
      d = lowFocus(d, at(13, 20)).data;
      const plan = rescuePlan(d, at(13, 20))!;
      if (plan.steps.length === 0) continue;
      const after = look(applyRescue(d, plan.steps, at(13, 20)).data, at(13, 20)).conflict?.shortfallMinutes ?? 0;
      expect(plan.left).toBe(after);
      expect(plan.left).toBeLessThan(plan.shortfall);
    }
  });

  it("never moves a goal's work past the goal", () => {
    let d = addGoal(
      traveller(evenings("20:00", "21:00")),
      { title: "exam", targetDate: day(2), items: Array.from({ length: 6 }, (_, i) => ({ title: `c${i}`, minutes: 60 })), review: null },
      at(13),
      TODAY,
    ).data;
    d = { ...d, tasks: d.tasks.map((t) => ({ ...t, importance: 2 as const })) };
    const plan = rescuePlan(d, at(13))!;
    for (const s of plan.steps) if (s.kind === "postpone") for (const m of s.moves) expect(m.to <= day(1)).toBe(true);
  });
});

describe("a task and its minutes", () => {
  it("raising the estimate of a finished task leaves nothing remaining", () => {
    let d = add(traveller(evenings("19:00", "22:00")), "essay", 60);
    const id = byTitle(d, "essay").id;
    d = ops.finishTask(d, id, at(13)).data;
    d = ops.editTask(d, id, { estimatedMinutes: 120 }, at(13)).data;
    expect(byTitle(d, "essay")).toMatchObject({ status: "done", remainingMinutes: 0 });
  });

  it("a repeating task always has its full length left, also after an edit or switching to and fro", () => {
    let d = add(traveller(evenings("19:00", "22:00")), "vocab", 30, { deadline: null, recurrence: { freq: "daily" }, minSessionMinutes: 15 });
    const id = byTitle(d, "vocab").id;
    d = ops.editTask(d, id, { estimatedMinutes: 50 }, at(13)).data;
    expect(byTitle(d, "vocab").remainingMinutes).toBe(50);
    d = ops.logTaskProgress(d, id, 30, at(13)).data;
    expect(byTitle(d, "vocab").remainingMinutes).toBe(50);
    d = ops.editTask(d, id, { recurrence: null }, at(13)).data;
    expect(byTitle(d, "vocab").remainingMinutes).toBe(50);
  });

  it("finishing a repeating task ends the series, running or not", () => {
    const base = add(traveller(evenings("13:00", "22:00")), "vocab", 30, { deadline: null, recurrence: { freq: "daily" }, minSessionMinutes: 15 });
    const id = byTitle(base, "vocab").id;
    const riding = board(base, { focus: "steady", carriage: "rain" }, at(13)).data;
    const done = ops.finishTask(riding, id, at(13, 20)).data;
    expect(byTitle(done, "vocab").status).toBe("done");
    expect(done.sessions.filter((s) => s.status === "active" || s.status === "planned")).toHaveLength(0);
    expect(byTitle(ops.finishTask(base, id, at(13)).data, "vocab").status).toBe("done");
  });

  it("logging the last of a running task closes its station", () => {
    let d = add(traveller(evenings("13:00", "22:00")), "essay", 60);
    d = board(d, { focus: "steady", carriage: "rain" }, at(13)).data;
    d = ops.logTaskProgress(d, byTitle(d, "essay").id, 60, at(13, 20)).data;
    expect(byTitle(d, "essay").status).toBe("done");
    expect(d.sessions.some((s) => s.status === "active")).toBe(false);
    expect(d.journeys[0].phase).toBe("final");
  });

  it("taking the estimate off a running task closes its station", () => {
    let d = add(traveller(evenings("13:00", "22:00")), "essay", 60);
    d = board(d, { focus: "steady", carriage: "rain" }, at(13)).data;
    d = ops.editTask(d, byTitle(d, "essay").id, { estimatedMinutes: 0 }, at(13, 20)).data;
    expect(byTitle(d, "essay").status).toBe("inbox");
    expect(d.sessions.map((s) => s.status)).toEqual(["partial"]);
  });
});

describe("pinned stations", () => {
  const pinned = () => {
    let d = traveller(evenings("18:00", "22:00"));
    d = add(d, "essay", 60);
    d = add(d, "maths", 60);
    const s = d.sessions.find((x) => x.taskId === byTitle(d, "essay").id)!;
    return ops.moveStation(d, s.id, "20:00", at(13)).data;
  };

  it("leave the route with a finished task", () => {
    let d = pinned();
    d = ops.finishTask(d, byTitle(d, "essay").id, at(14)).data;
    expect(upcomingOn(d.sessions, TODAY).some((s) => s.taskId === byTitle(d, "essay").id)).toBe(false);
  });

  it("shrink with their task", () => {
    let d = pinned();
    d = ops.editTask(d, byTitle(d, "essay").id, { estimatedMinutes: 30 }, at(14)).data;
    const s = upcomingOn(d.sessions, TODAY).filter((x) => x.taskId === byTitle(d, "essay").id);
    expect(s.reduce((a, x) => a + x.workMinutes, 0)).toBe(30);
  });

  it("of a daily task are no longer than the task, and a lengthened one ends later on the clock", () => {
    let d = add(traveller(evenings("18:00", "22:00")), "drills", 60, { deadline: null, recurrence: { freq: "daily" } });
    const id = byTitle(d, "drills").id;
    d = ops.moveStation(d, upcomingOn(d.sessions, TODAY)[0].id, "19:00", at(13)).data;
    d = ops.resizeStation(d, upcomingOn(d.sessions, TODAY)[0].id, 30, at(13)).data;
    const longer = upcomingOn(d.sessions, TODAY)[0];
    expect(Date.parse(longer.plannedEnd) - Date.parse(longer.plannedStart)).toBe(90 * 60_000);
    d = ops.editTask(d, id, { estimatedMinutes: 30 }, at(13)).data;
    expect(upcomingOn(d.sessions, TODAY)).toMatchObject([{ plannedMinutes: 30, workMinutes: 30, locked: true }]);
  });

  it("do not stay at an hour that is no study time any more", () => {
    let d: NocturneData = { ...pinned(), windows: evenings("18:00", "20:15") };
    d = ops.replan(d, "task-change", at(14)).data;
    for (const s of upcomingOn(d.sessions, TODAY)) expect(minutesFrom(TODAY, s.plannedEnd)).toBeLessThanOrEqual(20 * 60 + 15);
  });
});

describe("the task list", () => {
  it("has under Today what tonight holds: a daily task leaves once it is done", () => {
    let d = traveller(evenings("13:00", "22:00"));
    d = add(d, "vocab", 30, { deadline: null, recurrence: { freq: "daily" }, minSessionMinutes: 15 });
    d = add(d, "essay", 60, { deadline: day(5) });
    const ids = (g: { title: string }[]) => g.map((t) => t.title);
    expect(ids(groupTasks(d.tasks, d.sessions, TODAY).today)).toContain("vocab");
    const vocab = byTitle(d, "vocab").id;
    const sessions = d.sessions.map((s) => (s.taskId === vocab ? { ...s, status: "done" as const, creditedMinutes: 30 } : s));
    const g = groupTasks(d.tasks, sessions, TODAY);
    expect(ids(g.today)).not.toContain("vocab");
    expect(ids(g.upcoming)).toContain("vocab");
  });
});

describe("what moved", () => {
  it("a station finished early hands nothing to another day", () => {
    let d = add(add(traveller(evenings("13:00", "22:00")), "essay", 50), "maths", 100);
    d = board(d, { focus: "steady", carriage: "rain" }, at(13)).data;
    const active = d.sessions.find((s) => s.status === "active")!;
    const before = d.sessions.filter((s) => s.status !== "done");
    const closed = { ...active, status: "done" as const, endedBy: "early" as const, completedMinutes: 8, creditedMinutes: active.workMinutes, actualEnd: at(13, 8).toISOString() };
    const after = d.sessions.map((s) => (s.id === active.id ? closed : s));
    expect(diffRoutes(before, after, at(13, 5).toISOString()).transfers).toEqual([]);
  });
});

