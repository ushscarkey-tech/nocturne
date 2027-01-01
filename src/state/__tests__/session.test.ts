import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedData } from "@/core/seed";
import type { NocturneData } from "@/core/types";
import { MemoryRepository } from "@/data/memory";
import { installFakeBrowser } from "@/data/__tests__/fakeBrowser";

const account = vi.hoisted(() => ({ data: null as unknown, fail: false, saves: 0, user: null as { id: string; email: string; name: string } | null }));
vi.mock("@/data/cloud", () => {
  const repository = () => ({
    kind: "firebase" as const,
    load: async () => account.data,
    save: async (next: unknown) => {
      if (account.fail) throw new Error("refused");
      account.saves++;
      account.data = next;
    },
    replaceAll: async (next: unknown) => {
      account.data = next;
    },
  });
  const signIn = async () => {
    account.user = { id: "cloud-user", email: "a@example.com", name: "A" };
  };
  return {
    isCloudConfigured: true,
    cloudKind: "firebase",
    getCloud: async () => ({ kind: "firebase", currentUser: async () => account.user, signIn, signInWithGoogle: signIn, signUp: async () => (await signIn(), "signed-in"), signOut: async () => void (account.user = null), repository }),
  };
});

const { bootstrap, enterSample, leaveSample, resetDemo, signIn, signInWithGoogle, signOut, signUp } = await import("../session");
const { settled, useStore } = await import("../store");
const { createTask, updateProfile } = await import("../actions");

const OWN = "nocturne:v1:demo";
const SAMPLE = "nocturne:v1:sample";
const draft = (title: string) => ({ title, description: "", deadline: null, estimatedMinutes: 30, interest: 3, difficulty: 3, importance: 3, splittable: true, minSessionMinutes: 15, maxSessionMinutes: 60, recurrence: null, lineId: null }) as const;
const stored = (key = OWN) => JSON.parse(browser.storage.getItem(key) ?? "null") as NocturneData | null;
const titles = (d: NocturneData | null | undefined) => d?.tasks.map((t) => t.title);
const shown = () => useStore.getState();

let browser: ReturnType<typeof installFakeBrowser>;
beforeEach(async () => {
  browser = installFakeBrowser();
  Object.assign(account, { data: null, fail: false, saves: 0, user: null });
  shown().reset();
  await bootstrap();
  updateProfile({ onboardedAt: "2026-09-01T00:00:00.000Z", name: "Me" });
  createTask(draft("Mine"));
  await settled();
});
afterEach(async () => {
  await settled();
  browser.uninstall();
});

describe("looking around with samples", () => {
  it("leaves the traveller's own data alone, whatever is done there", async () => {
    const before = browser.storage.getItem(OWN);
    await enterSample();
    expect(shown().sample).toBe(true);
    createTask(draft("Tried out"));
    await settled();
    expect(titles(stored(SAMPLE))).toContain("Tried out");
    expect(browser.storage.getItem(OWN)).toBe(before);
    // A reload stays there, and so does the way back.
    shown().reset();
    await bootstrap();
    expect(shown().sample).toBe(true);
    await leaveSample();
    expect(shown().sample).toBe(false);
    expect(titles(shown().data)).toEqual(["Mine"]);
    expect(browser.storage.keys().filter((k) => k.includes("sample"))).toEqual([]);
  });

  it("waits for a save in flight, and starts without the last notice", async () => {
    createTask(draft("Just added"));
    shown().notify({ headline: "x", lines: [], tone: "route" });
    await Promise.all([enterSample(), enterSample()]);
    expect(titles(stored())).toEqual(["Mine", "Just added"]);
    expect(shown().notice?.headline).not.toBe("x");
  });

  it("keeps changes that could not be saved for the way back", async () => {
    browser.storage.fail = "quota";
    createTask(draft("No room"));
    await settled();
    expect(shown().syncError).not.toBeNull();
    await enterSample();
    expect(shown().sample).toBe(true);
    expect(shown().syncError).toBeNull();
    browser.storage.fail = null;
    await leaveSample();
    await settled();
    expect(titles(shown().data)).toEqual(["Mine", "No room"]);
    expect(titles(stored())).toEqual(["Mine", "No room"]);
  });

  it("brings back data that only this tab has when storage is refused", async () => {
    browser.storage.fail = "blocked";
    shown().reset();
    await bootstrap();
    expect(shown().repo).toBeInstanceOf(MemoryRepository);
    createTask(draft("Only here"));
    await enterSample();
    expect(titles(shown().data)).not.toContain("Only here");
    await leaveSample();
    expect(titles(shown().data)).toEqual(["Only here"]);
  });

  it("does not show samples to someone who erased this browser's data", async () => {
    await enterSample();
    // Another tab, still on the traveller's own.
    shown().reset();
    browser.storage.removeItem("nocturne:sample");
    await bootstrap();
    browser.storage.setItem("nocturne:sample", "1");
    await resetDemo();
    expect(shown().sample).toBe(false);
    expect(shown().data?.tasks).toEqual([]);
  });

  it("never carries samples into an account", async () => {
    for (const enter of [() => signIn("a", "b"), () => signUp("A", "a", "b"), signInWithGoogle]) {
      account.data = null;
      browser.storage.removeItem(`${OWN}:meta`);
      await enterSample();
      await enter();
      await bootstrap();
      expect(shown().mode).toBe("cloud");
      expect(titles(account.data as NocturneData)).toEqual(["Mine"]);
      expect(browser.storage.getItem(SAMPLE)).toBeNull();
      await signOut();
      browser.storage.setItem(OWN, JSON.stringify({ ...(account.data as NocturneData) }));
      await bootstrap();
    }
  });

  it("sends nothing to the account while looking around, and keeps what it refused", async () => {
    await signIn("a", "b");
    await bootstrap();
    account.fail = true;
    createTask(draft("Refused"));
    await enterSample();
    account.fail = false;
    const { saves } = account;
    createTask(draft("Tried out"));
    await settled();
    expect(account.saves).toBe(saves);
    await leaveSample();
    await settled();
    expect(shown().mode).toBe("cloud");
    expect(titles(account.data as NocturneData)).toEqual(["Mine", "Refused"]);
  });
});

describe("samples loaded into the traveller's own data", () => {
  it("go, and tonight is planned again around what stays", async () => {
    vi.useFakeTimers({ now: new Date(2026, 8, 26, 19, 30), toFake: ["Date"] });
    const data = createSeedData(new Date(), { onboardedAt: "2026-09-01T00:00:00.000Z", locale: "ko" }, "ko");
    browser.storage.setItem(OWN, JSON.stringify(data));
    shown().reset();
    await bootstrap();
    createTask(draft("내가 만든 일"));
    await leaveSample();
    await settled();
    expect(titles(stored())).toEqual(["내가 만든 일"]);
    const mine = stored()!.tasks[0].id;
    const tonight = stored()!.sessions.filter((s) => s.date === "2026-09-26");
    expect(tonight.map((s) => s.taskId)).toEqual([mine]);
    expect(new Date(tonight[0].plannedStart).getHours()).toBe(19);
    vi.useRealTimers();
  });
});

