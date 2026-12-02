import { describe, expect, it } from "vitest";
import {
  board,
  depart,
  finishEarly,
  issueTicket,
  journeyFor,
  lowFocus,
  needMoreTime,
  pause,
  resume,
  resumeService,
} from "../journey";
import * as ops from "../ops";
import { createEmptyData } from "../seed";
import { upcomingOn } from "../sessions";
import { PROFILE_DEFAULTS, type NocturneData, type StudyWindow } from "../types";

// Saturday, Sep 26 2026, local time.
const at = (h: number, m = 0) => new Date(2026, 8, 26, h, m);
const TODAY = "2026-09-26";
const allDay: StudyWindow = {
  id: "w",
  userId: "u",
  dayOfWeek: null,
  specificDate: TODAY,
  startTime: "07:00",
  endTime: "23:00",
  recurring: false,
  enabled: true,
  kind: "available",
};

function withTasks(): NocturneData {
  const base = createEmptyData({
    id: "u",
    name: "T",
    timezone: "UTC",
    createdAt: at(7).toISOString(),
    preferredCarriage: "rain",
    autoTunnel: true,
    ...PROFILE_DEFAULTS,
  });
  let d: NocturneData = { ...base, windows: [allDay] };
  for (const title of ["essay", "problem set", "reading"]) {
    d = ops.addTask(
      d,
      {
        title,
        description: "",
        deadline: TODAY,
        estimatedMinutes: 50,
        interest: 3,
        difficulty: 3,
        importance: 3,
        splittable: true,
        minSessionMinutes: 25,
        maxSessionMinutes: 60,
        recurrence: null,
        lineId: null,
      },
      at(8),
    ).data;
  }
  return d;
}

const activeCount = (d: NocturneData) => d.sessions.filter((s) => s.status === "active").length;

describe("only one station runs at a time", () => {
  it("boarding twice starts one station", () => {
    const once = board(withTasks(), { focus: "steady", carriage: "rain" }, at(9));
    expect(activeCount(once.data)).toBe(1);
    const twice = board(once.data, { focus: "sharp", carriage: "moon" }, at(9, 1));
    expect(activeCount(twice.data)).toBe(1);
    expect(twice.data).toBe(once.data);
    expect(twice.change).toBeNull();
  });

  it("departing twice starts one station", () => {
    let d = board(withTasks(), { focus: "steady", carriage: "rain" }, at(9)).data;
    d = finishEarly(d, at(9, 20), false).data;
    expect(activeCount(d)).toBe(0);
    expect(journeyFor(d, TODAY)?.phase).toBe("stop");
    const once = depart(d, at(9, 30)).data;
    expect(activeCount(once)).toBe(1);
    const twice = depart(once, at(9, 31)).data;
    expect(activeCount(twice)).toBe(1);
    expect(twice).toBe(once);
  });

  it("departing from the cabin does not start a second station", () => {
    const d = board(withTasks(), { focus: "steady", carriage: "rain" }, at(9)).data;
    expect(upcomingOn(d.sessions, TODAY).length).toBeGreaterThan(0);
    expect(depart(d, at(9, 5)).data).toBe(d);
  });

  it("resuming service while a station runs is a no-op", () => {
    const d = board(withTasks(), { focus: "steady", carriage: "rain" }, at(9)).data;
    const result = resumeService(d, at(9, 10), "low");
    expect(activeCount(result.data)).toBe(1);
    expect(result.data).toBe(d);
    expect(result.change).toBeNull();
  });

  it("resumeService still departs when nothing is running", () => {
    let d = board(withTasks(), { focus: "steady", carriage: "rain" }, at(9)).data;
    d = finishEarly(d, at(9, 20), false).data;
    const result = resumeService(d, at(9, 40), "steady");
    expect(activeCount(result.data)).toBe(1);
    expect(journeyFor(result.data, TODAY)?.phase).toBe("cabin");
  });
});

describe("stale or unknown journeys", () => {
  it("issueTicket returns no ticket for an unknown journey", () => {
    const d = withTasks();
    const result = issueTicket(d, "missing", at(23));
    expect(result.ticket).toBeNull();
    expect(result.data).toBe(d);
  });

  it("station actions without a journey record do not throw", () => {
    const d = board(withTasks(), { focus: "steady", carriage: "rain" }, at(9)).data;
    const orphan: NocturneData = { ...d, journeys: [] };
    expect(() => finishEarly(orphan, at(9, 20), false)).not.toThrow();
    expect(() => needMoreTime(orphan, at(9, 20), 10)).not.toThrow();
    expect(() => lowFocus(orphan, at(9, 20))).not.toThrow();
    const paused = pause(orphan, at(9, 20)).data;
    expect(() => resume(paused, at(9, 25))).not.toThrow();
    expect(resume(paused, at(9, 25)).data.sessions.find((s) => s.status === "active")?.resumedAt).toBe(at(9, 25).toISOString());
  });
});
