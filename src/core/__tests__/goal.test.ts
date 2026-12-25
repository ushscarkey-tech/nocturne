import { describe, expect, it } from "vitest";
import { arrivalForecast } from "../arrival";
import { addGoal, goalStatus, moveGoalDate, goalTasks, parseScope, reviewMinutes } from "../goal";
import { forecast } from "../planner";
import { createEmptyData } from "../seed";
import { PROFILE_DEFAULTS, type NocturneData } from "../types";

const now = new Date(2026, 11, 7, 12, 0); // a Monday, before the evening
const today = "2026-12-07";
const data = (hours = 3): NocturneData => {
  const d = createEmptyData({ id: "u", name: "", timezone: "Asia/Seoul", createdAt: now.toISOString(), preferredCarriage: "rain", autoTunnel: true, ...PROFILE_DEFAULTS });
  return {
    ...d,
    windows: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ id: `w${day}`, userId: "u", dayOfWeek: day, specificDate: null, startTime: "19:00", endTime: `${19 + hours}:00`, recurring: true, enabled: true, kind: "available" as const })),
  };
};
const status = (d: NocturneData) => goalStatus(d.lines[0], d.tasks, arrivalForecast(forecast({ tasks: d.tasks, windows: d.windows, sessions: d.sessions, userId: "u" }, now), d.tasks, today), today);

describe("parseScope", () => {
  it("reads one item per line, with bullets, numbers and times", () => {
    expect(parseScope("- 세포와 물질대사 2시간\n2. 항상성 90분\n유전 (1시간 30분)\n\n생태계", 60)).toEqual([
      { title: "세포와 물질대사", minutes: 120 },
      { title: "항상성", minutes: 90 },
      { title: "유전", minutes: 90 },
      { title: "생태계", minutes: 60 },
    ]);
  });
  it("expands a range of units but not a range of pages", () => {
    expect(parseScope("수학 3~5단원 1시간", 30).map((i) => i.title)).toEqual(["수학 3단원", "수학 4단원", "수학 5단원"]);
    expect(parseScope("Chapters 1-3", 30).map((i) => i.title)).toEqual(["Chapter 1", "Chapter 2", "Chapter 3"]);
    expect(parseScope("교과서 30~45쪽", 30)).toEqual([{ title: "교과서 30~45쪽", minutes: 30 }]);
  });
  it("keeps unit numbers at the start of a line", () => {
    expect(parseScope("1단원\n2단원", 45).map((i) => i.title)).toEqual(["1단원", "2단원"]);
  });
  it("splits a single line at commas", () => {
    expect(parseScope("듣기, 독해, 문법 40분", 30)).toEqual([
      { title: "듣기", minutes: 30 },
      { title: "독해", minutes: 30 },
      { title: "문법", minutes: 40 },
    ]);
  });
  it("is empty for blank text", () => expect(parseScope("  \n ", 30)).toEqual([]));
});

describe("goalTasks", () => {
  const items = [{ title: "a", minutes: 120 }, { title: "b", minutes: 60 }];
  it("ends the work before the day, and the review last", () => {
    expect(goalTasks({ title: "g", targetDate: "2026-12-20", items, review: "총복습" }, today).map((t) => [t.title, t.deadline])).toEqual([
      ["a", "2026-12-18"],
      ["b", "2026-12-18"],
      ["총복습", "2026-12-19"],
    ]);
  });
  it("never sets a deadline in the past", () => {
    expect(goalTasks({ title: "g", targetDate: today, items, review: "r" }, today).every((t) => t.deadline === today)).toBe(true);
  });
  it("keeps the review between 30 minutes and 3 hours", () => {
    expect(reviewMinutes([{ title: "a", minutes: 30 }])).toBe(30);
    expect(reviewMinutes([{ title: "a", minutes: 3000 }])).toBe(180);
  });
});

describe("goal status", () => {
  it("is on track when the plan fits, and finishes before the day", () => {
    const d = addGoal(data(), { title: "생명 중간고사", targetDate: "2026-12-20", items: parseScope("1~6단원 1시간", 60), review: "총복습" }, now, today).data;
    const s = status(d);
    expect(s.state).toBe("on-track");
    expect(s.tasksTotal).toBe(7);
    expect(s.finishes! < "2026-12-20").toBe(true);
    expect(s.perDay).toBeGreaterThan(0);
  });
  it("says how much does not fit", () => {
    const d = addGoal(data(1), { title: "g", targetDate: "2026-12-10", items: [{ title: "a", minutes: 900 }], review: null }, now, today).data;
    const s = status(d);
    expect(s.state).toBe("short");
    expect(s.short).toBeGreaterThan(500);
  });
  it("is done when every task is, and past when the day went by", () => {
    const d = addGoal(data(), { title: "g", targetDate: "2026-12-20", items: [{ title: "a", minutes: 60 }], review: null }, now, today).data;
    expect(status({ ...d, tasks: d.tasks.map((t) => ({ ...t, status: "done" as const, remainingMinutes: 0 })) })).toMatchObject({ state: "done", fraction: 1 });
    expect(status({ ...d, lines: [{ ...d.lines[0], targetDate: "2026-12-01" }] }).state).toBe("past");
  });
});

describe("moving a goal to another day", () => {
  const made = () => addGoal(data(), { title: "g", targetDate: "2026-12-20", items: [{ title: "a", minutes: 60 }, { title: "b", minutes: 60 }], review: "r" }, now, today).data;
  const deadlines = (d: NocturneData) => d.tasks.map((t) => t.deadline);
  it("takes unfinished work along and leaves finished work alone", () => {
    const d = made();
    d.tasks[0] = { ...d.tasks[0], status: "done" };
    const next = moveGoalDate(d, d.lines[0].id, "2026-12-25", now, today).data;
    expect(next.lines[0].targetDate).toBe("2026-12-25");
    expect(deadlines(next)).toEqual(["2026-12-18", "2026-12-23", "2026-12-24"]);
  });
  it("keeps everything between today and the day before", () => {
    const d = made();
    expect(deadlines(moveGoalDate(d, d.lines[0].id, "2026-12-08", now, today).data)).toEqual([today, today, today]);
  });
  it("gives dates to undated work, and takes them off again", () => {
    const d = made();
    const open = moveGoalDate(d, d.lines[0].id, null, now, today).data;
    expect(deadlines(open)).toEqual([null, null, null]);
    expect(deadlines(moveGoalDate(open, d.lines[0].id, "2026-12-20", now, today).data)).toEqual(["2026-12-19", "2026-12-19", "2026-12-19"]);
  });
});
