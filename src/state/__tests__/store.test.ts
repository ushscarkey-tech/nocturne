import { beforeEach, describe, expect, it } from "vitest";
import { createSeedData } from "@/core/seed";
import type { NocturneData } from "@/core/types";
import type { ChangeSet, Repository } from "@/data/repository";
import { useStore } from "../store";

const seed = () => createSeedData(new Date(2026, 8, 26, 20, 0), { onboardedAt: "2026-09-01T00:00:00.000Z", locale: "ko" });
const settle = () => new Promise((r) => setTimeout(r, 0));

class FakeRepo implements Repository {
  readonly kind = "local" as const;
  saves: { next: NocturneData; changes: ChangeSet }[] = [];
  failNext = 0;
  stored: NocturneData | null = null;
  async load() {
    return this.stored;
  }
  async save(next: NocturneData, changes: ChangeSet) {
    if (this.failNext > 0) {
      this.failNext--;
      throw Object.assign(new Error("exceeded the quota"), { name: "QuotaExceededError" });
    }
    this.saves.push({ next, changes });
    this.stored = next;
  }
  async replaceAll(next: NocturneData) {
    if (this.failNext > 0) {
      this.failNext--;
      throw new Error("nope");
    }
    this.stored = next;
  }
}

let repo: FakeRepo;
beforeEach(() => {
  repo = new FakeRepo();
  useStore.getState().reset();
  useStore.getState().begin("demo", repo);
  useStore.getState().ready(seed());
});

describe("store saving", () => {
  it("includes a failed change in the next save, with a translated error meanwhile", async () => {
    const base = useStore.getState().data!;
    repo.failNext = 1;
    const a = { ...base, tasks: base.tasks.slice(1) };
    useStore.getState().commit(a);
    await settle();
    expect(useStore.getState().syncError).toBe("기기 저장 공간이 가득 찼어요");
    const b = { ...a, profile: { ...a.profile, name: "B" } };
    useStore.getState().commit(b);
    await settle();
    expect(useStore.getState().syncError).toBeNull();
    const last = repo.saves.at(-1)!;
    expect(last.changes.deletes.tasks).toEqual([base.tasks[0].id]);
    expect(last.changes.profile?.name).toBe("B");
  });

  it("adopts another tab's data and replays unsaved changes on top", async () => {
    const base = useStore.getState().data!;
    repo.failNext = 1;
    const mine = { ...base, profile: { ...base.profile, shortStops: true } };
    useStore.getState().commit(mine);
    await settle();
    const theirs = { ...base, tasks: [...base.tasks, { ...base.tasks[0], id: "theirs" }] };
    useStore.getState().adopt(theirs);
    await settle();
    const data = useStore.getState().data!;
    expect(data.profile.shortStops).toBe(true);
    expect(data.tasks.some((t) => t.id === "theirs")).toBe(true);
    expect(repo.stored?.profile.shortStops).toBe(true);
  });

  it("resets when another tab clears the device", () => {
    useStore.getState().adopt(null);
    expect(useStore.getState().status).toBe("idle");
  });

  it("keeps the current data when replacing everything fails (L9)", async () => {
    const before = useStore.getState().data;
    repo.failNext = 1;
    await expect(useStore.getState().replaceAll({ ...before!, tasks: [] })).rejects.toThrow();
    expect(useStore.getState().data).toBe(before);
  });
});
