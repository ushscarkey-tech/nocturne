import { describe, expect, it } from "vitest";
import {
  arrive,
  board,
  depart,
  endJourney,
  extendStop,
  finishEarly,
  issueTicket,
  journeyFor,
  lowFocus,
  needMoreTime,
  pause,
  removeTask,
} from "../journey";
import * as ops from "../ops";
import { createSeedData } from "../seed";
import { elapsedSeconds, upcomingOn } from "../sessions";
import { archiveStats, focusByDay, summarizeJourney, ticketFace } from "../stats";
import { addDays, diffDays } from "../time";
import type { NocturneData } from "../types";
import { add, at, byTitle, evenings, only, TODAY, traveller } from "./helpers";

const go = (d: NocturneData, now: Date) => board(d, { focus: "steady", carriage: "rain" }, now).data;
const three = (windows = evenings("19:00", "23:00")) => {
  let d = traveller(windows);
  for (const t of ["a", "b", "c"]) d = add(d, t, 50);
  return d;
};
const TOMORROW = addDays(TODAY, 1);

describe("the archive agrees with its tickets", () => {
  it("'finished as planned' is the share on the tickets, taken together", () => {
    const now = at(18);
    const d = createSeedData(now, {}, "en");
    const nights = d.journeys.map((j) => summarizeJourney(d, j));
    const work = nights.reduce((a, n) => a + n.completedWork, 0);
    const planned = nights.reduce((a, n) => a + n.plannedMinutes, 0);
    const stats = archiveStats(d, TODAY);
    expect(stats.completionRate).toBeCloseTo(work / planned, 5);
    expect(stats.stationsCompleted).toBe(nights.reduce((a, n) => a + n.stationsCompleted, 0));
  });

  it("a night that has not been collected yet, or is still running, is not in the percentage", () => {
    let d = go(three(), at(19));
    d = endJourney(d, at(19, 30)).data;
    expect(archiveStats(d, TODAY).completionRate).toBe(0);
    d = issueTicket(d, d.journeys[0].id, at(19, 31)).data;
    const face = ticketFace(d, d.journeys[0]);
    expect(Math.round(archiveStats(d, TODAY).completionRate * 100)).toBe(face.completion);
  });

  it("counts stations over the same 28 days as the rest of the panel", () => {
    const d = createSeedData(at(18), {}, "en");
    const shift = (date: string) => addDays(date, -10);
    const old: NocturneData = {
      ...d,
      sessions: d.sessions.filter((s) => s.date < TODAY).map((s) => ({ ...s, date: shift(s.date) })),
      journeys: d.journeys.map((j) => ({ ...j, date: shift(j.date) })),
    };
    expect(archiveStats(old, TODAY).stationsCompleted).toBe(archiveStats(d, TODAY).stationsCompleted);
    expect(archiveStats(d, TODAY).weekFocused).toBe(focusByDay(d.sessions, TODAY, 7).reduce((a, x) => a + x.minutes, 0));
  });

  it("the sample's finished tasks were finished on a night they were ridden", () => {
    const d = createSeedData(at(18), {}, "en");
    for (const t of d.tasks.filter((x) => x.status === "done")) {
      const last = d.sessions.filter((s) => s.taskId === t.id && s.status === "done").map((s) => s.actualEnd!).sort().at(-1);
      expect(t.completedAt).toBe(last);
    }
  });
});

describe("a ticket", () => {
  it("does not say 100% or ROUTE COMPLETE with stations left behind", () => {
    let d = go(add(traveller(evenings("19:00", "23:00")), "a", 50), at(19));
    d = add(d, "joined on the way", 50, {}, at(19, 10));
    d = finishEarly(d, at(19, 40), false).data;
    d = endJourney(d, at(19, 42)).data;
    const s = summarizeJourney(d, d.journeys[0]);
    const face = ticketFace(d, d.journeys[0]);
    expect(d.sessions.some((x) => x.endedBy === "unreached")).toBe(true);
    expect(face.completion).toBeLessThan(100);
    expect(face.status).not.toBe("ROUTE COMPLETE");
    expect(s.stationsCompleted).toBeLessThan(s.stationsTotal);
    expect(s.delayMinutes).toBe(0);
  });

  it("counts every station when one tap finished a task that had several", () => {
    let d = add(traveller(evenings("19:00", "23:00")), "big", 180);
    d = go(d, at(19));
    d = finishEarly(d, at(19, 30), true).data;
    const s = summarizeJourney(d, d.journeys[0]);
    expect(s.completionRate).toBe(1);
    expect(s.stationsCompleted).toBe(s.stationsTotal);
  });

  it("keeps its figures when a task it left behind is deleted later", () => {
    let d = go(three(), at(19));
    d = finishEarly(d, at(19, 40), false).data;
    d = endJourney(d, at(19, 42)).data;
    const before = ticketFace(d, d.journeys[0]);
    const left = d.sessions.find((s) => s.endedBy === "unreached")!.taskId;
    d = removeTask(d, left, at(12, 0, 27)).data;
    expect(ticketFace(d, d.journeys[0])).toEqual(before);
  });
});

describe("leaving the app", () => {
  it("overnight: the night closes with its ticket and no station stays 'planned'", () => {
    let d = go(three(), at(19));
    d = ops.ensureDay(d, at(9, 0, 27));
    expect(journeyFor(d, TODAY)?.phase).toBe("final");
    expect(d.sessions.filter((s) => s.date === TODAY && (s.status === "planned" || s.status === "active"))).toHaveLength(0);
    expect(d.tickets).toHaveLength(1);
    expect(d.sessions.every((s) => s.status !== "done" || s.endedBy)).toBe(true);
    // Nothing more to do: the same object comes back.
    expect(ops.ensureDay(d, at(9, 1, 27))).toBe(d);
  });

  it("before boarding: the board never shows stations whose time has gone", () => {
    const d = three();
    expect(ops.ensureDay(d, at(18))).toBe(d);
    const late = ops.ensureDay(d, at(21));
    const first = upcomingOn(late.sessions, TODAY)[0];
    expect(new Date(first.plannedStart).getTime()).toBeGreaterThanOrEqual(at(21).getTime());
    // And the boarding still counts as late against the original departure.
    const boarded = board(late, { focus: "steady", carriage: "rain" }, at(21));
    expect(boarded.change?.reason).toBe("late-start");
    expect(journeyFor(boarded.data, TODAY)!.plannedDeparture).toBe(d.sessions.map((s) => s.plannedStart).sort()[0]);
  });

  it("past the end of study time there is no train to board", () => {
    const d = ops.ensureDay(three(), at(23, 30));
    expect(upcomingOn(d.sessions, TODAY)).toHaveLength(0);
    const r = board(three(), { focus: "steady", carriage: "rain" }, at(23, 30));
    expect(r.data.journeys.some((j) => j.startedAt)).toBe(false);
  });

  it("on the platform for hours: service is paused until the next real departure, or the night ends", () => {
    let d = go(three(), at(19));
    d = finishEarly(d, at(19, 40), false).data;
    expect(journeyFor(d, TODAY)?.phase).toBe("stop");
    const hour = ops.ensureDay(d, at(21));
    const j = journeyFor(hour, TODAY)!;
    expect(j.phase).toBe("paused");
    expect(j.stopEndsAt).toBe(upcomingOn(hour.sessions, TODAY)[0].plannedStart);
    expect(new Date(j.stopEndsAt!).getTime()).toBeGreaterThanOrEqual(at(21).getTime());
    expect(journeyFor(ops.ensureDay(d, at(23, 30)), TODAY)?.phase).toBe("final");
  });

  it("no station departs after study time is over", () => {
    let d = go(three(), at(19));
    d = finishEarly(d, at(19, 40), false).data;
    d = depart(d, at(23, 20)).data;
    expect(d.sessions.some((s) => s.status === "active")).toBe(false);
    expect(journeyFor(d, TODAY)?.phase).toBe("final");
  });

  it("with a station paused, the rest of the route moves along", () => {
    let d = go(three(), at(19));
    d = pause(d, at(19, 10)).data;
    d = ops.ensureDay(d, at(20, 30));
    const active = d.sessions.find((s) => s.status === "active")!;
    // 40 minutes are left on the clock.
    expect(active.plannedEnd).toBe(at(21, 10).toISOString());
    expect(upcomingOn(d.sessions, TODAY)[0].plannedStart >= active.plannedEnd).toBe(true);
  });

  it("work finished on another device leaves tonight's route, and an empty evening changes nothing", () => {
    const d = three();
    const synced = { ...d, tasks: d.tasks.map((t) => (t.title === "a" ? { ...t, status: "done" as const, remainingMinutes: 0 } : t)) };
    const ensured = ops.ensureDay(synced, at(18));
    expect(upcomingOn(ensured.sessions, TODAY).some((s) => s.taskId === byTitle(d, "a").id)).toBe(false);
    const empty = traveller(evenings("19:00", "23:00"));
    expect(ops.ensureDay(empty, at(18))).toBe(empty);
  });

  it("in another time zone, stations move into study time as it is there", () => {
    const d = three();
    const moved: NocturneData = { ...d, windows: evenings("08:00", "12:00") };
    for (const s of upcomingOn(ops.ensureDay(moved, at(7)).sessions, TODAY)) expect(new Date(s.plannedStart).getHours()).toBeLessThan(12);
  });
});

describe("the phase and the route agree", () => {
  it("a stop with nothing after it is the final station", () => {
    let d = add(add(traveller(evenings("19:00", "23:00")), "a", 50), "b", 50);
    d = go(d, at(19));
    d = finishEarly(d, at(19, 40), false).data;
    const rest = upcomingOn(d.sessions, TODAY)[0].taskId;
    d = ops.finishTask(d, rest, at(19, 41)).data;
    expect(journeyFor(d, TODAY)?.phase).toBe("final");
  });

  it("a stop extended past the end of study time is the final station", () => {
    let d = traveller([only(TODAY, "19:00", "20:20")]);
    d = add(add(d, "a", 40), "b", 30);
    d = go(d, at(19));
    d = arrive(d, at(19, 40)).data;
    expect(journeyFor(d, TODAY)?.phase).toBe("stop");
    for (let i = 0; i < 6; i++) d = extendStop(d, at(19, 41), 5).data;
    expect(upcomingOn(d.sessions, TODAY)).toHaveLength(0);
    expect(journeyFor(d, TODAY)?.phase).toBe("final");
  });

  it("more time never runs under a pinned station", () => {
    let d = three();
    const last = upcomingOn(d.sessions, TODAY)[1];
    d = ops.moveStation(d, last.id, "20:00", at(18)).data;
    d = go(d, at(19));
    d = needMoreTime(d, at(19, 20), 30).data;
    const active = d.sessions.find((s) => s.status === "active")!;
    for (const s of upcomingOn(d.sessions, TODAY)) expect(s.plannedStart >= active.plannedEnd).toBe(true);
  });
});

describe("minutes ridden", () => {
  it("a station left within a minute never happened", () => {
    let d = go(three(), at(19));
    d = lowFocus(d, new Date(at(19).getTime() + 20_000)).data;
    expect(d.sessions.filter((s) => s.status === "partial")).toHaveLength(0);
    expect(d.sessions.every((s) => s.status !== "planned" || (s.actualStart === null && s.elapsedSeconds === 0))).toBe(true);
    expect(upcomingOn(d.sessions, TODAY).reduce((a, s) => a + s.workMinutes, 0)).toBe(150);
  });

  it("credits no more than the task still needed", () => {
    let d = add(traveller(evenings("19:00", "23:00")), "a", 50);
    d = go(d, at(19));
    d = { ...d, tasks: d.tasks.map((t) => ({ ...t, remainingMinutes: 20 })) };
    d = finishEarly(d, at(19, 30), false).data;
    expect(d.sessions.find((s) => s.status === "done")!.creditedMinutes).toBe(20);
  });

  it("finishing a daily task for tonight takes its other stations off the route", () => {
    let d = traveller(evenings("19:00", "23:00"));
    d = add(d, "drills", 100, { deadline: null, recurrence: { freq: "daily" }, maxSessionMinutes: 50 });
    d = go(d, at(19));
    expect(upcomingOn(d.sessions, TODAY).length).toBeGreaterThan(0);
    d = finishEarly(d, at(19, 20), true).data;
    expect(upcomingOn(d.sessions, TODAY)).toHaveLength(0);
    expect(byTitle(d, "drills").status).toBe("active");
  });

  it("focus never exceeds the time that passed", () => {
    let d = go(three(), at(19));
    d = needMoreTime(d, at(19, 5), 30).data;
    const s = d.sessions.find((x) => x.status === "active")!;
    expect(elapsedSeconds(s, at(19, 5)) / 60).toBeLessThanOrEqual(5);
    d = arrive(d, at(23)).data;
    const done = d.sessions.find((x) => x.status === "done")!;
    expect(done.completedMinutes).toBe(80);
    expect((new Date(done.actualEnd!).getTime() - new Date(done.actualStart!).getTime()) / 60_000).toBe(80);
  });
});

it("midnight belongs to the evening before: one journey, one day", () => {
  let d = add(traveller(evenings("22:00", "01:30")), "late", 150, { deadline: TOMORROW });
  d = go(d, at(23));
  d = ops.ensureDay(d, at(0, 20, 27));
  expect(d.journeys).toHaveLength(1);
  expect(d.sessions.every((s) => s.date === TODAY)).toBe(true);
  expect(diffDays(TODAY, TOMORROW)).toBe(1);
});
