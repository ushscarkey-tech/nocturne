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
    const ride = { ...data.sessions.find((s) => s.date === data.journeys[0].date)!, id: "ride", taskId: "own" };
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
});
