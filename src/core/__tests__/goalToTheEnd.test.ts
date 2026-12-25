import { describe, expect, it } from "vitest";
import { arrivalForecast } from "../arrival";
import { addGoal, goalStatus, parseScope } from "../goal";
import { arrive, board, depart, finishEarly, lowFocus, needMoreTime, pause, resume } from "../journey";
import { activeSession, remainingSeconds, upcomingOn } from "../sessions";
import { ensureDay } from "../ops";
import { forecast } from "../planner";
import { createEmptyData } from "../seed";
import { addDays, serviceDate } from "../time";
import { PROFILE_DEFAULTS, type NocturneData } from "../types";

/** The promise the app makes: do what tonight says, every night, and the goal is finished before its day. */
const START = "2026-12-07";
const TARGET = "2026-12-21";

function setUp(scope: string): NocturneData {
  const now = new Date(`${START}T12:00:00`);
  const base = createEmptyData({ id: "u", name: "", timezone: "", createdAt: now.toISOString(), preferredCarriage: "rain", autoTunnel: true, ...PROFILE_DEFAULTS });
  const data: NocturneData = {
    ...base,
    windows: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: `w${d}`, userId: "u", dayOfWeek: d, specificDate: null, startTime: "19:00", endTime: "22:30", recurring: true, enabled: true, kind: "available" as const })),
  };
  return addGoal(data, { title: "exam", targetDate: TARGET, items: parseScope(scope, 60), review: "review" }, now, START).data;
}

type Mishap = (d: NocturneData, now: Date, station: number) => { data: NocturneData; now: Date };

/** Ride one whole evening on the real engine, minute by minute. */
function night(data: NocturneData, date: string, mishap?: Mishap): NocturneData {
  let now = new Date(`${date}T19:00:00`);
  let d = ensureDay(data, now);
  if (upcomingOn(d.sessions, date).length === 0) return d;
  d = board(d, { focus: "steady", carriage: "rain" }, now).data;
  for (let station = 0; station < 20; station++) {
    if (!activeSession(d.sessions)) {
      const j = d.journeys.find((x) => x.date === date)!;
      if (j.phase === "final" || upcomingOn(d.sessions, date).length === 0) break;
      now = new Date(Math.max(now.getTime() + 60_000, j.stopEndsAt ? Date.parse(j.stopEndsAt) : 0, Date.parse(upcomingOn(d.sessions, date)[0].plannedStart)));
      d = depart(d, now).data;
      if (!activeSession(d.sessions)) break;
    }
    if (mishap) ({ data: d, now } = mishap(d, now, station));
    const running = activeSession(d.sessions);
    if (!running) continue;
    now = new Date(now.getTime() + remainingSeconds(running, now) * 1000 + 500);
    d = arrive(d, now).data;
    expect(d.sessions.filter((s) => s.status === "active").length).toBeLessThanOrEqual(1);
  }
  return d;
}

function finish(d: NocturneData): NocturneData {
  // Work whose time is used up is confirmed, as the app asks at the stop.
  return { ...d, tasks: d.tasks.map((t) => (t.status === "active" && t.remainingMinutes <= 0 ? { ...t, status: "done" as const } : t)) };
}

function ride(d: NocturneData, opts: { skip?: number[]; mishap?: Mishap } = {}) {
  for (let i = 0; addDays(START, i) < TARGET; i++) {
    if (opts.skip?.includes(i)) continue;
    d = finish(night(d, addDays(START, i), opts.mishap));
  }
  const now = new Date(`${TARGET}T09:00:00`);
  const f = forecast({ tasks: d.tasks, windows: d.windows, sessions: d.sessions, userId: "u" }, now);
  return { d, status: goalStatus(d.lines[0], d.tasks, arrivalForecast(f, d.tasks, serviceDate(now)), serviceDate(now)) };
}
const at = (d: NocturneData, min: number, from: Date) => new Date(from.getTime() + min * 60_000);

describe("a goal, ridden to the end", () => {
  const scope = "1~8단원 1시간\n기출문제 3시간\n오답 정리 90분";

  it("is finished before the day by following tonight's route", () => {
    const { status } = ride(setUp(scope));
    expect(status).toMatchObject({ state: "done", left: 0, fraction: 1 });
  });

  it("is still finished after three nights off", () => {
    const { status } = ride(setUp(scope), { skip: [2, 3, 8] });
    expect(status.state).toBe("done");
  });

  it("is still finished when nights go wrong", () => {
    const mishap: Mishap = (d, now, station) => {
      if (station % 3 === 0) {
        const t = at(d, 12, now);
        return { data: lowFocus(d, t).data, now: t };
      }
      if (station % 3 === 1) {
        const t = at(d, 10, now);
        const back = at(d, 18, now);
        return { data: needMoreTime(resume(pause(d, t).data, back).data, back, 10).data, now: back };
      }
      const t = at(d, 15, now);
      return { data: finishEarly(d, t, false).data, now: t };
    };
    const { d, status } = ride(setUp(scope), { mishap });
    expect(status.state).toBe("done");
    // Nothing is credited beyond what a task was estimated at.
    for (const t of d.tasks) {
      const credited = d.sessions.filter((s) => s.taskId === t.id).reduce((a, s) => a + s.creditedMinutes, 0);
      expect(credited).toBeLessThanOrEqual(t.estimatedMinutes + 1);
    }
  });

  it("is studied in the order it was written, with the review last", () => {
    // Seven days, three-hour evenings: tight enough to tempt the spread out of order.
    for (const [items, days] of [["1~6단원 1시간\n기출문제 2시간\n오답 정리 90분", 7], ["1~8단원 1시간\n기출문제 3시간", 9], ["1~5단원 50분\n요약 40분\n기출 100분", 6], ["1~12단원 45분", 14]] as const) {
      const now = new Date(`${START}T12:00:00`);
      let d = addGoal({ ...setUp("x"), tasks: [], lines: [] }, { title: "exam", targetDate: addDays(START, days), items: parseScope(items, 60), review: "review" }, now, START).data;
      const f = forecast({ tasks: d.tasks, windows: d.windows, sessions: [], userId: "u" }, new Date(`${addDays(START, -1)}T12:00:00`));
      const first = d.tasks.map((t) => f.days.findIndex((x) => (x.allocations[t.id] ?? 0) > 0));
      const last = d.tasks.map((t) => f.days.reduce((m, x, i) => ((x.allocations[t.id] ?? 0) > 0 ? i : m), -1));
      expect(first.every((x) => x >= 0)).toBe(true);
      for (let i = 1; i < first.length; i++) expect(first[i]).toBeGreaterThanOrEqual(last[i - 1]);
      for (const x of f.days) expect(x.load).toBeLessThanOrEqual(x.capacity + 0.5);
      // And in the evenings themselves: no station of a later chapter before an earlier one.
      const order: string[] = [];
      for (let i = 0; i < days; i++) {
        d = finish(night(d, addDays(START, i)));
        for (const s of d.sessions.filter((s) => s.date === addDays(START, i) && s.creditedMinutes > 0).sort((a, b) => a.plannedStart.localeCompare(b.plannedStart))) order.push(s.taskId);
      }
      const rank = order.map((id) => d.tasks.findIndex((t) => t.id === id));
      expect(rank).toEqual([...rank].sort((a, b) => a - b));
    }
  });

  it("warns from the first day when it cannot be done", () => {
    const d = setUp("1~40단원 2시간");
    const now = new Date(`${START}T12:00:00`);
    const f = forecast({ tasks: d.tasks, windows: d.windows, sessions: d.sessions, userId: "u" }, now);
    const s = goalStatus(d.lines[0], d.tasks, arrivalForecast(f, d.tasks, START), START);
    expect(s.state).toBe("short");
    expect(s.short).toBeGreaterThan(20 * 60);
  });
});
