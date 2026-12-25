import { describe, expect, it } from "vitest";
import { board } from "../journey";
import { addTask, ensureDay, type TaskDraft } from "../ops";
import { forecast } from "../planner";
import { createEmptyData } from "../seed";
import { PROFILE_DEFAULTS, type NocturneData } from "../types";

const at = (h: number, m = 0) => new Date(2026, 11, 7, h, m);
const day = "2026-12-07";
const draft = (title: string, minutes: number, deadline = day): TaskDraft => ({
  title, description: "", deadline, estimatedMinutes: minutes, interest: 3, difficulty: 3, importance: 4, splittable: true, minSessionMinutes: 25, maxSessionMinutes: 60, recurrence: null, lineId: null,
});

/** One hour of maths, boarded at 19:00, with room for more after it. */
function riding(): NocturneData {
  let d: NocturneData = {
    ...createEmptyData({ id: "u", name: "", timezone: "", createdAt: at(12).toISOString(), preferredCarriage: "rain", autoTunnel: true, ...PROFILE_DEFAULTS }),
    windows: [{ id: "w", userId: "u", dayOfWeek: null, specificDate: day, startTime: "19:00", endTime: "23:30", recurring: false, enabled: true, kind: "available" }],
  };
  d = addTask(d, draft("maths", 60), at(12)).data;
  return board(ensureDay(d, at(19)), { focus: "steady", carriage: "rain" }, at(19)).data;
}
const mathsPlanned = (d: NocturneData) => {
  const id = d.tasks.find((t) => t.title === "maths")!.id;
  return d.sessions.filter((s) => s.taskId === id && (s.status === "active" || s.status === "planned")).reduce((a, s) => a + s.workMinutes, 0);
};

describe("re-planning in the middle of a station", () => {
  it("does not plan the minutes already ridden a second time", () => {
    const before = riding();
    expect(mathsPlanned(before)).toBe(60);
    const after = addTask(before, draft("urgent", 45), at(19, 40)).data;
    expect(mathsPlanned(after)).toBe(60);
    expect(after.sessions.some((s) => s.status === "planned" && s.taskId === after.tasks.find((t) => t.title === "urgent")!.id)).toBe(true);
  });
  it("does not forecast them on another day either", () => {
    const d = riding();
    const f = forecast({ tasks: d.tasks, windows: d.windows, sessions: d.sessions, userId: "u" }, at(19, 40));
    expect(f.days.slice(1).every((x) => Object.keys(x.allocations).length === 0)).toBe(true);
    expect(f.unscheduled).toEqual({});
  });
});
