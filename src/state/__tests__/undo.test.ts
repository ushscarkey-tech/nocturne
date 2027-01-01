import { beforeEach, describe, expect, it } from "vitest";
import { createSeedData } from "@/core/seed";
import { arrivalForecast } from "@/core/arrival";
import { goalStatus } from "@/core/goal";
import { forecast } from "@/core/planner";
import { activeSession } from "@/core/sessions";
import { serviceDate } from "@/core/time";
import { MemoryRepository } from "@/data/memory";
import * as A from "../actions";
import { useStore } from "../store";

const S = () => useStore.getState();
const D = () => S().data!;

beforeEach(() => {
  S().reset();
  S().begin("demo", new MemoryRepository());
  S().ready(createSeedData(new Date(), { onboardedAt: "2026-09-01T00:00:00.000Z" }, "en"));
});

const open = () => D().tasks.find((t) => t.status === "active" && !t.recurrence)!;

const DRAFT: A.TaskDraft = {
  title: "",
  description: "",
  deadline: null,
  estimatedMinutes: 60,
  interest: 3,
  difficulty: 3,
  importance: 3,
  splittable: true,
  minSessionMinutes: 25,
  maxSessionMinutes: 50,
  recurrence: null,
  lineId: null,
};

describe("undo", () => {
  it("takes back a completed task exactly, route included", () => {
    const before = D();
    const t = open();
    A.completeTask(t.id);
    expect(D().tasks.find((x) => x.id === t.id)!.status).toBe("done");
    expect(S().undo).toMatchObject({ kind: "complete", taskId: t.id, title: t.title });
    expect(A.undoLast()).toBe(true);
    expect(D()).toBe(before);
    expect(S()).toMatchObject({ undo: null, notice: null, routeMemo: null });
    expect(A.undoLast()).toBe(false);
  });

  it("takes back a deleted task with its steps and its stations", () => {
    const t = open();
    A.addStep(t.id, "first page");
    const before = structuredClone(D());
    A.deleteTask(t.id);
    expect(D().tasks.some((x) => x.id === t.id && x.status !== "archived")).toBe(false);
    expect(S().undo?.kind).toBe("delete");
    A.undoLast();
    expect(D()).toEqual(before);
  });

  it("takes back completing the task that is running", () => {
    A.setWeeklyWindows([{ days: [0, 1, 2, 3, 4, 5, 6], start: "04:00", end: "03:59" }]);
    A.board("steady", "rain");
    const active = activeSession(D().sessions);
    if (!active) throw new Error("nothing boarded");
    A.completeTask(active.taskId);
    expect(activeSession(D().sessions)).toBeUndefined();
    A.undoLast();
    expect(activeSession(D().sessions)).toEqual(active);
  });

  it("lasts only until the next change, or until the offer is cleared", () => {
    const t = open();
    A.completeTask(t.id);
    A.ensureToday();
    expect(S().undo).not.toBeNull();
    A.updateProfile({ name: "B" });
    expect(S().undo).toBeNull();
    A.completeTask(open().id);
    A.clearUndo();
    expect(S().undo).toBeNull();
    expect(A.undoLast()).toBe(false);
  });

  it("is saved like any other change", async () => {
    const before = D();
    A.deleteTask(open().id);
    await new Promise((r) => setTimeout(r, 0));
    A.undoLast();
    await new Promise((r) => setTimeout(r, 0));
    expect(S().syncError).toBeNull();
    expect(D()).toBe(before);
  });
});

describe("task and goal actions", () => {
  it("reopening gives no more time than the task has, and none without an estimate", () => {
    const short = A.createTask({ ...DRAFT, title: "short", estimatedMinutes: 20 });
    A.completeTask(short.id);
    A.reopenTask(short.id);
    expect(D().tasks.find((t) => t.id === short.id)).toMatchObject({ status: "active", remainingMinutes: 20 });
    const idea = A.createTask({ ...DRAFT, title: "idea", estimatedMinutes: 0 });
    A.completeTask(idea.id);
    A.reopenTask(idea.id);
    expect(D().tasks.find((t) => t.id === idea.id)).toMatchObject({ status: "inbox", remainingMinutes: 0 });
  });

  it("a task attached to a dated goal is due before it, and the goal counts it", () => {
    const line = D().lines[0];
    const t = A.createTask({ ...DRAFT, title: "loose", estimatedMinutes: 60 });
    A.attachTask(t.id, line.id);
    const now = new Date();
    const today = serviceDate(now);
    expect(D().tasks.find((x) => x.id === t.id)!.deadline! < line.targetDate!).toBe(true);
    const f = forecast({ tasks: D().tasks, windows: D().windows, sessions: D().sessions, userId: D().profile.id }, now);
    const s = goalStatus(line, D().tasks, arrivalForecast(f, D().tasks, today), today);
    if (s.state === "on-track") expect(s.finishes! <= line.targetDate!).toBe(true);
    else expect(s.short).toBeGreaterThan(0);
  });

  it("a longer station counts what its task has running", () => {
    A.setWeeklyWindows([{ days: [0, 1, 2, 3, 4, 5, 6], start: "04:00", end: "03:59" }]);
    for (const t of D().tasks) if (t.status === "active") A.deleteTask(t.id);
    const t = A.createTask({ ...DRAFT, title: "long", estimatedMinutes: 100, deadline: serviceDate(new Date()) });
    A.board("steady", "rain");
    const next = D().sessions.find((s) => s.taskId === t.id && s.status === "planned");
    if (!next) return; // Too close to 04:00 for a second station.
    A.resizeSession(next.id, 60);
    const work = D().sessions.filter((s) => s.taskId === t.id && (s.status === "planned" || s.status === "active")).reduce((a, s) => a + s.workMinutes, 0);
    expect(work).toBeLessThanOrEqual(100);
  });
});
