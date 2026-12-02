import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSeedData } from "@/core/seed";
import type { NocturneData, Task } from "@/core/types";
import { parseBackup, rekey, exportBackup } from "../backup";
import { CorruptDataError, LocalRepository, salvageSnapshot, storageAvailable } from "../local";
import { applyChanges, diffData } from "../repository";
import { installFakeBrowser } from "./fakeBrowser";

const KEY = "nocturne:v1:demo";
const seed = () => createSeedData(new Date(2026, 8, 26, 20, 0), { onboardedAt: "2026-09-01T00:00:00.000Z" });

let browser: ReturnType<typeof installFakeBrowser>;
beforeEach(() => {
  browser = installFakeBrowser();
});
afterEach(() => browser.uninstall());

describe("LocalRepository: damaged data (H1)", () => {
  it("keeps a torn write, backs it up and never overwrites it", async () => {
    const raw = JSON.stringify(seed()).slice(0, -50);
    browser.storage.setItem(KEY, raw);
    const repo = new LocalRepository("demo");
    const error = await repo.load().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CorruptDataError);
    const { backupKey, salvaged } = error as CorruptDataError;
    expect(backupKey).toMatch(/^nocturne:v1:demo:corrupt:\d+$/);
    expect(browser.storage.getItem(backupKey!)).toBe(raw);
    expect(browser.storage.getItem(KEY)).toBe(raw);
    // Whole records survive; the half-written one at the end is dropped.
    expect(salvaged?.tasks.length).toBe(seed().tasks.length);
    expect(salvaged!.tickets.length).toBeLessThan(seed().tickets.length);
    expect(salvaged!.tickets.every((t) => typeof t.serial === "string")).toBe(true);
  });

  it("does not pile up copies of the same damaged value", async () => {
    browser.storage.setItem(KEY, "{\"profile\":");
    const repo = new LocalRepository("demo");
    await repo.load().catch(() => {});
    await repo.load().catch(() => {});
    expect(browser.storage.keys().filter((k) => k.includes(":corrupt:"))).toHaveLength(1);
  });

  it("treats a value without a profile as damaged", async () => {
    browser.storage.setItem(KEY, "[]");
    await expect(new LocalRepository("demo").load()).rejects.toBeInstanceOf(CorruptDataError);
  });

  it("repairs missing collections (M8) and keeps the original", async () => {
    const data = seed() as Partial<NocturneData>;
    delete data.tickets;
    delete data.windows;
    browser.storage.setItem(KEY, JSON.stringify(data));
    const loaded = await new LocalRepository("demo").load();
    expect(loaded?.tickets).toEqual([]);
    expect(loaded?.windows).toEqual([]);
    expect(loaded?.tasks.length).toBe(seed().tasks.length);
    expect(browser.storage.keys().some((k) => k.includes(":corrupt:"))).toBe(true);
  });

  it("salvages nothing from complete-but-invalid JSON", () => {
    expect(salvageSnapshot("{\"profile\":null}")).toBeNull();
  });
});

describe("LocalRepository: two tabs (H2)", () => {
  it("replays this tab's change on top of another tab's newer write", async () => {
    const repo = new LocalRepository("demo");
    const base = seed();
    await repo.replaceAll(base);
    await repo.load();

    // Another tab adds a task.
    const extra: Task = { ...base.tasks[0], id: "from-other-tab", title: "Other tab" };
    browser.otherTabWrites(KEY, JSON.stringify({ ...base, tasks: [...base.tasks, extra] }));

    // This tab, still on `base`, flips a setting.
    const next = { ...base, profile: { ...base.profile, shortStops: true } };
    const stored = await repo.save(next, diffData(base, next));
    const saved = JSON.parse(browser.storage.getItem(KEY)!) as NocturneData;
    expect(saved.tasks.some((t) => t.id === "from-other-tab")).toBe(true);
    expect(saved.profile.shortStops).toBe(true);
    expect(stored && stored.tasks.length).toBe(base.tasks.length + 1);
  });

  it("writes this tab's snapshot as is when nobody else wrote", async () => {
    const repo = new LocalRepository("demo");
    const base = seed();
    await repo.replaceAll(base);
    const next = { ...base, tasks: base.tasks.slice(1) };
    expect(await repo.save(next, diffData(base, next))).toBeUndefined();
    expect(browser.storage.getItem(KEY)).toBe(JSON.stringify(next));
  });

  it("hears other tabs' writes and clears, and re-reads when the tab is shown", async () => {
    const repo = new LocalRepository("demo");
    const base = seed();
    await repo.replaceAll(base);
    const heard: (NocturneData | null)[] = [];
    const stop = repo.watch((d) => heard.push(d));
    const changed = { ...base, profile: { ...base.profile, name: "Other" } };
    browser.otherTabWrites(KEY, JSON.stringify(changed));
    expect(heard.at(-1)?.profile.name).toBe("Other");
    // A torn value from another tab is ignored.
    browser.otherTabWrites(KEY, "{\"profile\":");
    expect(heard).toHaveLength(1);
    // Missed event: picked up when the tab becomes visible.
    browser.storage.setItem(KEY, JSON.stringify({ ...base, profile: { ...base.profile, name: "Later" } }));
    browser.becomeVisible();
    expect(heard.at(-1)?.profile.name).toBe("Later");
    browser.otherTabWrites(KEY, null);
    expect(heard.at(-1)).toBeNull();
    stop();
  });
});

describe("LocalRepository: storage and accounts", () => {
  it("knows when storage is blocked but not when it is only full (H3)", () => {
    expect(storageAvailable()).toBe(true);
    browser.storage.fail = "quota";
    expect(storageAvailable()).toBe(true);
    browser.storage.fail = "blocked";
    expect(storageAvailable()).toBe(false);
  });

  it("is not copied into another account once migrated, and is removed on sign-out (M5)", async () => {
    const repo = new LocalRepository("demo");
    await repo.replaceAll(seed());
    expect(repo.importable()).toBe(true);
    repo.markMigrated("user-a");
    expect(repo.importable()).toBe(false);
    repo.releaseAfterSignOut("user-a");
    expect(browser.storage.getItem(KEY)).toBeNull();
    expect(repo.importable()).toBe(true);
  });

  it("keeps this device's own data on sign-out, but never hands it to the next account", async () => {
    const repo = new LocalRepository("demo");
    await repo.replaceAll(seed());
    repo.releaseAfterSignOut("user-a");
    expect(browser.storage.getItem(KEY)).not.toBeNull();
    expect(repo.importable()).toBe(false);
  });
});

describe("backups (L4)", () => {
  it("round-trips through a backup file", () => {
    const data = seed();
    expect(parseBackup(exportBackup(data))).toEqual(data);
  });

  it("accepts a bare snapshot and rejects anything else", () => {
    expect(parseBackup(JSON.stringify(seed()))?.tasks.length).toBe(seed().tasks.length);
    expect(parseBackup("not json")).toBeNull();
    expect(parseBackup(JSON.stringify({ hello: "world" }))).toBeNull();
  });

  it("re-keys a restored backup to the account it goes into", () => {
    const data = rekey(seed(), "account");
    expect(data.profile.id).toBe("account");
    expect(data.tasks.every((t) => t.userId === "account")).toBe(true);
    expect(data.tickets.every((t) => t.userId === "account")).toBe(true);
  });
});

describe("applyChanges", () => {
  it("upserts, deletes and keeps the rest", () => {
    const base = seed();
    const next = { ...base, tasks: [{ ...base.tasks[0], title: "Changed" }, ...base.tasks.slice(2)] };
    const merged = applyChanges(base, diffData(base, next));
    expect(merged.tasks.map((t) => t.title)).toEqual(next.tasks.map((t) => t.title));
    expect(merged.sessions).toBe(base.sessions);
  });
});
