/**
 * DST nights, under a zone that has them. Node reads `process.env.TZ` when
 * it changes, and vitest runs each test file in its own worker, so setting it
 * here affects only this file.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as ops from "../ops";
import { createEmptyData } from "../seed";
import { routeOf, spanOf } from "../sessions";
import { atMinutes, clock, minutesFrom, serviceDate, serviceMinutes } from "../time";
import { PROFILE_DEFAULTS, type NocturneData, type StudyWindow } from "../types";

const previousTZ = process.env.TZ;
process.env.TZ = "America/New_York";
beforeAll(() => {
  process.env.TZ = "America/New_York";
});
afterAll(() => {
  if (previousTZ === undefined) delete process.env.TZ;
  else process.env.TZ = previousTZ;
});

// Fall back: Sun Nov 1 2026, 02:00 EDT → 01:00 EST (a 25-hour night).
const FALL = "2026-10-31";
// Spring forward: Sun Mar 8 2026, 02:00 EST → 03:00 EDT (a 23-hour night).
const SPRING = "2026-03-07";

function nightWindow(date: string): StudyWindow {
  return {
    id: `w-${date}`,
    userId: "u",
    dayOfWeek: null,
    specificDate: date,
    startTime: "23:00",
    endTime: "03:30",
    recurring: false,
    enabled: true,
    kind: "available",
  };
}

function night(date: string, now: Date): NocturneData {
  const base = createEmptyData({
    id: "u",
    name: "T",
    timezone: "America/New_York",
    createdAt: new Date(now.getTime() - 3_600_000).toISOString(),
    preferredCarriage: "rain",
    autoTunnel: true,
    ...PROFILE_DEFAULTS,
  });
  const empty: NocturneData = { ...base, windows: [nightWindow(date)] };
  return ops.addTask(
    empty,
    {
      title: "Long essay",
      description: "",
      deadline: date,
      estimatedMinutes: 600,
      interest: 3,
      difficulty: 3,
      importance: 3,
      splittable: true,
      minSessionMinutes: 25,
      maxSessionMinutes: 60,
      recurrence: null,
      lineId: null,
    },
    now,
  ).data;
}

describe("DST nights (America/New_York)", () => {
  it("runs in a zone with DST", () => {
    expect(new Date(2026, 9, 31, 12).getTimezoneOffset()).toBe(240);
    expect(new Date(2026, 10, 1, 12).getTimezoneOffset()).toBe(300);
  });

  describe("fall back", () => {
    it("rolls the service day over at 04:00 on the clock", () => {
      expect(serviceDate(new Date(2026, 10, 1, 3, 30))).toBe(FALL);
      expect(serviceDate(new Date(2026, 10, 1, 3, 59))).toBe(FALL);
      expect(serviceDate(new Date(2026, 10, 1, 4, 0))).toBe("2026-11-01");
    });

    it("maps wall-clock minutes both ways", () => {
      const end = atMinutes(FALL, 1440 + 210);
      expect(clock(end)).toBe("03:30");
      expect(minutesFrom(FALL, end)).toBe(1440 + 210);
      expect(serviceMinutes(new Date(2026, 10, 1, 3, 0))).toBe(1440 + 180);
      // 23:00 to 03:30 is 5½ real hours tonight, but still 270 clock minutes.
      const start = atMinutes(FALL, 23 * 60);
      expect((end.getTime() - start.getTime()) / 60_000).toBe(330);
    });

    it("plans stations right up to the end of Service Time", () => {
      const d = night(FALL, new Date(2026, 9, 31, 22, 0));
      const route = routeOf(d.sessions, FALL);
      expect(route.length).toBeGreaterThan(0);
      const spans = route.map(spanOf);
      for (const s of spans) {
        expect(s.start).toBeGreaterThanOrEqual(23 * 60);
        expect(s.end).toBeLessThanOrEqual(1440 + 210);
      }
      // The last hour of the window is used, not lost to the extra hour.
      expect(Math.max(...spans.map((s) => s.end))).toBeGreaterThanOrEqual(1440 + 150);
      const lastEnd = Math.max(...route.map((s) => new Date(s.plannedEnd).getTime()));
      expect(lastEnd).toBeGreaterThanOrEqual(new Date(2026, 10, 1, 2, 30).getTime());
      expect(lastEnd).toBeLessThanOrEqual(new Date(2026, 10, 1, 3, 30).getTime());
    });
  });

  describe("spring forward", () => {
    it("rolls the service day over at 04:00 on the clock", () => {
      expect(serviceDate(new Date(2026, 2, 8, 3, 59))).toBe(SPRING);
      expect(serviceDate(new Date(2026, 2, 8, 4, 0))).toBe("2026-03-08");
      expect(serviceDate(new Date(2026, 2, 8, 4, 30))).toBe("2026-03-08");
    });

    it("maps wall-clock minutes both ways", () => {
      const end = atMinutes(SPRING, 1440 + 210);
      expect(clock(end)).toBe("03:30");
      expect(minutesFrom(SPRING, end)).toBe(1440 + 210);
      // A time skipped by the clock change lands just after the gap.
      expect(clock(atMinutes(SPRING, 1440 + 150))).toBe("03:30");
    });

    it("never plans a station past the end of Service Time", () => {
      const d = night(SPRING, new Date(2026, 2, 7, 22, 0));
      const route = routeOf(d.sessions, SPRING);
      expect(route.length).toBeGreaterThan(0);
      for (const s of route) {
        expect(spanOf(s).start).toBeGreaterThanOrEqual(23 * 60);
        expect(spanOf(s).end).toBeLessThanOrEqual(1440 + 210);
        expect(new Date(s.plannedEnd).getTime()).toBeLessThanOrEqual(new Date(2026, 2, 8, 3, 30).getTime());
      }
    });
  });

  it("keeps ordinary nights unchanged", () => {
    expect(serviceDate(new Date(2026, 8, 25, 0, 30))).toBe("2026-09-24");
    expect(minutesFrom("2026-09-24", new Date(2026, 8, 25, 0, 30))).toBe(1440 + 30);
    expect(atMinutes("2026-09-24", 1440 + 30).getTime()).toBe(new Date(2026, 8, 25, 0, 30).getTime());
  });
});
