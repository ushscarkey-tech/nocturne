import { describe, expect, it } from "vitest";
import { hasSample, withoutSample } from "../sample";
import { createSeedData } from "../seed";

const seeded = (locale: "ko" | "en" = "ko") => createSeedData(new Date(2026, 8, 26, 20, 0), { onboardedAt: "2026-09-01T00:00:00.000Z", locale }, locale);

describe("sample data loaded into the traveller's own", () => {
  it("is recognised in any language and can be taken out whole", () => {
    for (const l of ["ko", "en"] as const) {
      const data = seeded(l);
      expect(hasSample(data)).toBe(true);
      const left = withoutSample(data);
      expect(hasSample(left)).toBe(false);
      for (const k of ["tasks", "lines", "sessions", "journeys", "tickets"] as const) expect(left[k]).toEqual([]);
      expect(left.windows.every((w) => w.recurring)).toBe(true);
      // Nothing of their own is left: setting up starts again.
      expect(left.profile.onboardedAt).toBeNull();
    }
  });

  it("leaves what the traveller added, even under the same name", () => {
    const data = seeded();
    const own = { ...data.tasks[0], id: "own", createdAt: "2026-09-26T11:03:27.412Z", lineId: data.lines[0].id };
    const ride = { ...data.sessions.find((s) => s.date === data.journeys[0].date)!, id: "ride", taskId: "own", actualStart: "2026-09-20T10:41:07.318Z" };
    const left = withoutSample({ ...data, tasks: [...data.tasks, own], sessions: [...data.sessions, ride] });
    expect(left.tasks).toEqual([{ ...own, lineId: null }]);
    expect(left.sessions.map((s) => s.id)).toEqual(["ride"]);
    expect(left.journeys).toEqual([data.journeys[0]]);
    expect(left.tickets).toHaveLength(1);
    expect(left.profile.onboardedAt).not.toBeNull();
  });

  it("is not seen in data without it", () => {
    expect(hasSample(withoutSample(seeded()))).toBe(false);
  });

  it("takes out only the extra morning that came with them, not one the traveller set", () => {
    const data = seeded();
    const extra = data.windows.find((w) => w.specificDate)!;
    const own = { ...extra, id: "own", specificDate: "2026-10-31" };
    expect(withoutSample({ ...data, windows: [...data.windows, own] }).windows.filter((w) => w.specificDate)).toEqual([own]);
    // Whatever the day or hour they were loaded, and wherever it is read.
    for (let day = 1; day <= 14; day++)
      for (const hour of [1, 12, 23]) {
        const left = withoutSample(createSeedData(new Date(2026, 8, day, hour, 30), {}, "ja"));
        expect(left.windows.some((w) => w.specificDate)).toBe(false);
        expect(left.profile.onboardedAt).toBeNull();
      }
  });

  it("does not start setting up again over study hours the traveller changed", () => {
    const data = seeded();
    const windows = data.windows.map((w, i) => (i === 0 ? { ...w, startTime: "06:00", endTime: "07:30" } : w));
    const left = withoutSample({ ...data, windows });
    expect(left.profile.onboardedAt).not.toBeNull();
    expect(left.windows.some((w) => w.startTime === "06:00")).toBe(true);
  });

  it("keeps a sample task the traveller wrote steps into, without the rides that came with it", () => {
    const data = seeded();
    const vocab = { ...data.tasks.find((t) => t.recurrence)!, steps: [{ id: "s", title: "1–15", done: false }] };
    const left = withoutSample({ ...data, tasks: data.tasks.map((t) => (t.id === vocab.id ? vocab : t)) });
    expect(left.tasks.map((t) => t.id)).toEqual([vocab.id]);
    expect(left.sessions.every((s) => s.status === "planned" && s.taskId === vocab.id)).toBe(true);
    expect(left.journeys).toEqual([]);
    expect(hasSample(left)).toBe(false);
  });

  it("leaves no journey running when its station was a sample and nothing else was ridden", () => {
    const data = seeded();
    const today = "2026-09-26";
    const own = { ...data.tasks[0], id: "own", title: "Mine", createdAt: "2026-09-26T11:03:27.412Z" };
    const [first, second] = data.sessions.filter((s) => s.date === today && s.status === "planned");
    const sessions = data.sessions.map((s) =>
      s.id === first.id ? { ...s, status: "active" as const, actualStart: "2026-09-26T11:05:09.101Z", resumedAt: "2026-09-26T11:05:09.101Z" } : s.id === second.id ? { ...s, taskId: "own" } : s,
    );
    const journey = { ...data.journeys[0], id: "tonight", date: today, phase: "cabin" as const, startedAt: "2026-09-26T11:05:09.101Z", completedAt: null };
    const left = withoutSample({ ...data, tasks: [...data.tasks, own], sessions, journeys: [...data.journeys, journey] });
    expect(left.sessions.map((s) => s.id)).toEqual([second.id]);
    expect(left.journeys).toEqual([]);
  });
});
