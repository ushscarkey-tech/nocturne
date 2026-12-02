import { describe, expect, it } from "vitest";
import { board } from "../journey";
import * as ops from "../ops";
import { createEmptyData } from "../seed";
import { activeSession, spanOf, upcomingOn } from "../sessions";
import { clock } from "../time";
import { PROFILE_DEFAULTS, type NocturneData, type StudyWindow } from "../types";

// Saturday, Sep 26 2026, local time. Service 19:00–01:00 (past midnight).
const at = (h: number, m = 0) => new Date(2026, 8, 26, h, m);
const TODAY = "2026-09-26";
const evening: StudyWindow = {
  id: "w",
  userId: "u",
  dayOfWeek: null,
  specificDate: TODAY,
  startTime: "19:00",
  endTime: "01:00",
  recurring: false,
  enabled: true,
  kind: "available",
};

function night(now = at(18)): NocturneData {
  const base = createEmptyData({
    id: "u",
    name: "T",
    timezone: "UTC",
    createdAt: at(9).toISOString(),
    preferredCarriage: "rain",
    autoTunnel: true,
    ...PROFILE_DEFAULTS,
  });
  let d: NocturneData = { ...base, windows: [evening] };
  for (const title of ["essay", "problem set", "reading"]) {
    d = ops.addTask(
      d,
      {
        title,
        description: "",
        deadline: TODAY,
        estimatedMinutes: 45,
        interest: 3,
        difficulty: 3,
        importance: 3,
        splittable: false,
        minSessionMinutes: 25,
        maxSessionMinutes: 60,
        recurrence: null,
        lineId: null,
      },
      now,
    ).data;
  }
  return d;
}

const lockedOverlaps = (d: NocturneData) => {
  const busy = d.sessions.filter((s) => s.date === TODAY && (s.status === "active" || (s.status === "planned" && s.locked)));
  return busy.some((a, i) => busy.some((b, j) => i < j && spanOf(a).start < spanOf(b).end && spanOf(b).start < spanOf(a).end));
};

describe("moving a station to a set time", () => {
  it("pins a station to a valid time and locks it", () => {
    const d = night();
    const [, second] = upcomingOn(d.sessions, TODAY);
    const result = ops.moveStation(d, second.id, "22:30", at(18));
    expect(result.problem).toBeNull();
    const moved = result.data.sessions.find((s) => s.id === second.id)!;
    expect(moved.locked).toBe(true);
    expect(clock(moved.plannedStart)).toBe("22:30");
  });

  it("reads a time after midnight as the same night", () => {
    const d = night();
    const [first] = upcomingOn(d.sessions, TODAY);
    const result = ops.moveStation(d, first.id, "00:10", at(18));
    expect(result.problem).toBeNull();
    const moved = result.data.sessions.find((s) => s.id === first.id)!;
    expect(spanOf(moved).start).toBe(1440 + 10);
  });

  it("refuses an empty or malformed time without throwing", () => {
    const d = night();
    const [first] = upcomingOn(d.sessions, TODAY);
    for (const bad of ["", "9", "25:00", "21:6", "ab:cd"]) {
      const result = ops.moveStation(d, first.id, bad, at(18));
      expect(result.problem).toBe("invalid");
      expect(result.data).toBe(d);
    }
  });

  it("refuses a time outside Service Time", () => {
    const d = night();
    const [first] = upcomingOn(d.sessions, TODAY);
    expect(ops.moveProblem(d, first.id, "18:30", at(18))).toBe("outside");
    expect(ops.moveProblem(d, first.id, "02:00", at(18))).toBe("outside");
    // Starts inside, but runs past the 01:00 close.
    expect(ops.moveProblem(d, first.id, "00:40", at(18))).toBe("outside");
  });

  it("refuses a time that has already passed", () => {
    const d = night(at(19, 30));
    const station = upcomingOn(d.sessions, TODAY).at(-1)!;
    expect(ops.moveProblem(d, station.id, "19:10", at(19, 30))).toBe("past");
  });

  it("refuses to stack a station on a locked one", () => {
    const d = night();
    const [first, second] = upcomingOn(d.sessions, TODAY);
    const locked = ops.moveStation(d, first.id, "21:00", at(18));
    expect(locked.problem).toBeNull();
    const result = ops.moveStation(locked.data, second.id, "21:00", at(18));
    expect(result.problem).toBe("overlap");
    expect(result.data).toBe(locked.data);
    expect(ops.moveProblem(locked.data, second.id, "21:20", at(18))).toBe("overlap");
    expect(lockedOverlaps(locked.data)).toBe(false);
  });

  it("refuses to stack a station on the running one", () => {
    const d = board(night(at(19)), { focus: "steady", carriage: "rain" }, at(19)).data;
    const running = activeSession(d.sessions)!;
    expect(running).toBeDefined();
    const next = upcomingOn(d.sessions, TODAY)[0];
    expect(ops.moveProblem(d, next.id, "19:10", at(19, 5))).toBe("overlap");
    expect(ops.moveProblem(d, next.id, clock(running.plannedEnd), at(19, 5))).toBeNull();
  });
});
