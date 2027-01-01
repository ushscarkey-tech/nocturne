import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedData } from "@/core/seed";
import { serviceDate } from "@/core/time";
import { routeOf } from "@/core/sessions";
import { MemoryRepository } from "@/data/memory";
import { board, ensureToday } from "../actions";
import { useStore } from "../store";

const at = new Date(2026, 8, 26, 19, 0);

describe("the notice on boarding", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(at);
    useStore.getState().reset();
    useStore.getState().begin("demo", new MemoryRepository());
    useStore.getState().ready(createSeedData(at, { onboardedAt: "2026-09-01T00:00:00.000Z", locale: "ko" }));
    ensureToday();
    useStore.getState().dismissNotice();
  });
  afterEach(() => vi.useRealTimers());

  const next = () => routeOf(useStore.getState().data!.sessions, serviceDate(new Date())).find((s) => s.status === "planned")!;

  it("says nothing when the train leaves on time with the route as it was", () => {
    vi.setSystemTime(new Date(next().plannedStart));
    board("steady", "rain");
    expect(routeOf(useStore.getState().data!.sessions, serviceDate(new Date())).some((s) => s.status === "active")).toBe(true);
    expect(useStore.getState().notice).toBeNull();
  });

  it("still says so when leaving late moves the end of the night", () => {
    vi.setSystemTime(new Date(Date.parse(next().plannedStart) + 45 * 60_000));
    board("steady", "rain");
    expect(useStore.getState().notice?.headlineKey).toBe("change.headline");
  });
});
