import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSeedData } from "@/core/seed";
import type { NocturneData } from "@/core/types";
import { diffData } from "../repository";
import { SupabaseRepository, TABLES } from "../supabase";
import { installFakeBrowser } from "./fakeBrowser";

type Row = Record<string, unknown> & { id: string };

/** Just enough of the PostgREST query builder for SupabaseRepository. */
function fakeSupabase(userId: string) {
  const tables = new Map<string, Map<string, Row>>();
  const log: string[] = [];
  const state = { failUpsertOn: null as string | null, offline: false };
  const table = (name: string) => tables.get(name) ?? tables.set(name, new Map()).get(name)!;

  const from = (name: string) => {
    let op: "select" | "upsert" | "delete" = "select";
    let rows: Row[] = [];
    const filters: ((r: Row) => boolean)[] = [];
    const run = (single: boolean) => {
      if (state.offline) return { data: null, error: { message: "TypeError: Failed to fetch", code: "" } };
      const t = table(name);
      if (op === "upsert") {
        if (state.failUpsertOn === name) return { data: null, error: { message: "boom", code: "XX000" } };
        log.push(`upsert ${name} ${rows.length}`);
        for (const r of rows) t.set(r.id, { created_at: "2026-09-01T00:00:00.000Z", ...t.get(r.id), ...r }); // column default
        return { data: null, error: null };
      }
      const hit = [...t.values()].filter((r) => filters.every((f) => f(r)));
      if (op === "delete") {
        log.push(`delete ${name} ${hit.length}`);
        for (const r of hit) t.delete(r.id);
        return { data: null, error: null };
      }
      return { data: single ? (hit[0] ?? null) : hit, error: null };
    };
    const builder = {
      select: () => builder,
      eq: (col: string, v: unknown) => (filters.push((r) => r[col] === v), builder),
      gte: (col: string, v: string) => (filters.push((r) => String(r[col]) >= v), builder),
      in: (col: string, vs: unknown[]) => (filters.push((r) => vs.includes(r[col])), builder),
      upsert: (r: Row | Row[]) => ((op = "upsert"), (rows = Array.isArray(r) ? r : [r]), builder),
      delete: () => ((op = "delete"), builder),
      maybeSingle: () => Promise.resolve(run(true)),
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => Promise.resolve(run(false)).then(resolve, reject),
    };
    return builder;
  };
  // Every row belongs to the user, as RLS would ensure.
  const client = { from } as unknown as SupabaseClient;
  return { client, tables, table, log, state, userId };
}

const USER = "user-1";
const seed = (): NocturneData => {
  const d = createSeedData(new Date(2026, 8, 26, 20, 0), { id: USER, onboardedAt: "2026-09-01T00:00:00.000Z" });
  return d;
};

let browser: ReturnType<typeof installFakeBrowser>;
beforeEach(() => {
  browser = installFakeBrowser();
});
afterEach(() => browser.uninstall());

describe("SupabaseRepository.replaceAll (M10)", () => {
  it("writes everything before deleting, and deletes only stale rows", async () => {
    const db = fakeSupabase(USER);
    const repo = new SupabaseRepository(USER, () => {}, () => db.client);
    const before = seed();
    await repo.replaceAll(before);
    db.table(TABLES.tasks).set("stale", { id: "stale", user_id: USER });
    db.log.length = 0;

    const next = { ...before, tasks: before.tasks.slice(0, 3) };
    await repo.replaceAll(next);
    const firstDelete = db.log.findIndex((l) => l.startsWith("delete"));
    expect(firstDelete).toBeGreaterThan(db.log.findLastIndex((l) => l.startsWith("upsert")));
    expect([...db.table("tasks").keys()].sort()).toEqual(next.tasks.map((t) => t.id).sort());
  });

  it("leaves the old data in place when a write fails part-way", async () => {
    const db = fakeSupabase(USER);
    const repo = new SupabaseRepository(USER, () => {}, () => db.client);
    const before = seed();
    await repo.replaceAll(before);
    db.state.failUpsertOn = "study_sessions";
    await expect(repo.replaceAll({ ...before, tasks: [] })).rejects.toBeTruthy();
    expect(db.table("tasks").size).toBe(before.tasks.length);
    expect(db.log.some((l) => l.startsWith("delete"))).toBe(false);
  });
});

describe("SupabaseRepository saves", () => {
  it("rounds fractional seconds and writes profile settings (H4, M4)", async () => {
    const db = fakeSupabase(USER);
    const repo = new SupabaseRepository(USER, () => {}, () => db.client);
    const base = seed();
    await repo.replaceAll(base);
    const s = base.sessions[0];
    const next = {
      ...base,
      profile: { ...base.profile, shortStops: true, skyMode: "journey" as const },
      sessions: [{ ...s, elapsedSeconds: 754.318 }, ...base.sessions.slice(1)],
    };
    await repo.save(next, diffData(base, next));
    expect(db.table("study_sessions").get(s.id)?.elapsed_seconds).toBe(754);
    expect(db.table("profiles").get(USER)).toMatchObject({ short_stops: true, sky_mode: "journey" });
    const loaded = await repo.load();
    expect(loaded?.profile.shortStops).toBe(true);
    expect(loaded?.profile.skyMode).toBe("journey");
  });

  it("keeps a failed change and sends it with the next save", async () => {
    const db = fakeSupabase(USER);
    const repo = new SupabaseRepository(USER, () => {}, () => db.client);
    const base = seed();
    await repo.replaceAll(base);
    const t0 = base.tasks[0];
    const a = { ...base, tasks: [{ ...t0, title: "First" }, ...base.tasks.slice(1)] };
    db.state.offline = true;
    await expect(repo.save(a, diffData(base, a))).rejects.toBeTruthy();
    expect(repo.hasPending()).toBe(true);
    db.state.offline = false;
    const b = { ...a, profile: { ...a.profile, name: "Renamed" } };
    await repo.save(b, diffData(a, b));
    expect(db.table("tasks").get(t0.id)?.title).toBe("First");
    expect(db.table("profiles").get(USER)?.name).toBe("Renamed");
    expect(repo.hasPending()).toBe(false);
  });

  it("opens offline from the copy on this device, then sends what changed (M10)", async () => {
    const db = fakeSupabase(USER);
    const base = seed();
    const first = new SupabaseRepository(USER, () => {}, () => db.client);
    await first.replaceAll(base);
    await first.load();

    // Offline: opens from the copy; a change is kept for later.
    db.state.offline = true;
    const errors: unknown[] = [];
    const offline = new SupabaseRepository(USER, (e) => errors.push(e), () => db.client);
    const local = await offline.load();
    expect(local?.tasks.length).toBe(base.tasks.length);
    expect(errors).toHaveLength(1);
    const edited = { ...local!, tasks: local!.tasks.slice(1) };
    await expect(offline.save(edited, diffData(local!, edited))).rejects.toBeTruthy();

    // Next start, online: the offline change reaches the server.
    db.state.offline = false;
    const online = new SupabaseRepository(USER, () => {}, () => db.client);
    const loaded = await online.load();
    expect(loaded?.tasks.length).toBe(base.tasks.length - 1);
    expect(db.table("tasks").has(base.tasks[0].id)).toBe(false);
  });
});
