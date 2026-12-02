import type { CollectionName, NocturneData, Profile } from "@/core/types";

export const COLLECTIONS: CollectionName[] = ["lines", "tasks", "windows", "sessions", "journeys", "tickets"];

type Entity = { id: string };

export interface ChangeSet {
  profile: Profile | null;
  upserts: Partial<Record<CollectionName, Entity[]>>;
  deletes: Partial<Record<CollectionName, string[]>>;
}

export interface Repository {
  /** `memory`: storage is blocked, so nothing outlives this tab. */
  readonly kind: "local" | "memory" | "supabase" | "firebase";
  load(): Promise<NocturneData | null>;
  /**
   * Persist a change. Local storage writes the whole snapshot; the cloud
   * backends apply the diff. When the stored data had moved on (another tab
   * wrote first), the change is replayed on top of it and the snapshot that
   * was actually stored is returned, for this tab to adopt.
   */
  save(next: NocturneData, changes: ChangeSet): Promise<NocturneData | void>;
  /** Replace everything (demo reset / loading sample data). */
  replaceAll(next: NocturneData): Promise<void>;
  /**
   * Hear about data written somewhere else (another tab), so this tab can
   * adopt it instead of overwriting it. Returns an unsubscribe function.
   * `null` means the stored data was removed.
   */
  watch?(listener: (data: NocturneData | null) => void): () => void;
  /** Changes that failed to reach the server and wait for the next save. */
  hasPending?(): boolean;
}

/**
 * Entities are updated immutably, so a changed record is a new object
 * reference. That makes diffing cheap and exact.
 */
export function diffData(prev: NocturneData, next: NocturneData): ChangeSet {
  const changes: ChangeSet = { profile: prev.profile !== next.profile ? next.profile : null, upserts: {}, deletes: {} };
  for (const name of COLLECTIONS) {
    const before = prev[name] as Entity[];
    const after = next[name] as Entity[];
    if (before === after) continue;
    const beforeById = new Map(before.map((e) => [e.id, e]));
    const afterIds = new Set(after.map((e) => e.id));
    const upserts = after.filter((e) => beforeById.get(e.id) !== e);
    const deletes = before.filter((e) => !afterIds.has(e.id)).map((e) => e.id);
    if (upserts.length) changes.upserts[name] = upserts;
    if (deletes.length) changes.deletes[name] = deletes;
  }
  return changes;
}

/**
 * Replay a change set on top of another snapshot: used when another tab
 * wrote first, so both tabs' edits survive (this change wins where they touch
 * the same record).
 */
export function applyChanges(base: NocturneData, changes: ChangeSet): NocturneData {
  const out = { ...base } as NocturneData;
  if (changes.profile) out.profile = changes.profile;
  for (const name of COLLECTIONS) {
    const upserts = (changes.upserts[name] ?? []) as Entity[];
    const deletes = new Set(changes.deletes[name] ?? []);
    if (upserts.length === 0 && deletes.size === 0) continue;
    const byId = new Map(upserts.map((e) => [e.id, e]));
    const merged = (base[name] as Entity[]).filter((e) => !deletes.has(e.id)).map((e) => byId.get(e.id) ?? e);
    const present = new Set(merged.map((e) => e.id));
    for (const e of upserts) if (!present.has(e.id) && !deletes.has(e.id)) merged.push(e);
    (out as unknown as Record<string, Entity[]>)[name] = merged;
  }
  return out;
}

/**
 * One change set covering several, with every record read from `next`:
 * an id that is still there is upserted (with its latest value), one that is
 * gone is deleted.
 */
export function resolveChanges(next: NocturneData, sets: ChangeSet[]): ChangeSet {
  const out: ChangeSet = { profile: sets.some((c) => c.profile) ? next.profile : null, upserts: {}, deletes: {} };
  for (const name of COLLECTIONS) {
    const ids = new Set<string>();
    for (const c of sets) {
      for (const e of c.upserts[name] ?? []) ids.add(e.id);
      for (const id of c.deletes[name] ?? []) ids.add(id);
    }
    if (ids.size === 0) continue;
    const byId = new Map((next[name] as Entity[]).map((e) => [e.id, e]));
    const upserts = [...ids].filter((id) => byId.has(id)).map((id) => byId.get(id)!);
    const deletes = [...ids].filter((id) => !byId.has(id));
    if (upserts.length) out.upserts[name] = upserts;
    if (deletes.length) out.deletes[name] = deletes;
  }
  return out;
}

export function isEmptyChange(c: ChangeSet): boolean {
  return !c.profile && Object.keys(c.upserts).length === 0 && Object.keys(c.deletes).length === 0;
}
