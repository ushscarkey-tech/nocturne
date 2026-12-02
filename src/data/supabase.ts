import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normalizeData, type CollectionName, type NocturneData, type Profile } from "@/core/types";
import { applyChanges, COLLECTIONS, isEmptyChange, resolveChanges, type ChangeSet, type Repository } from "./repository";
import type { CloudBackend } from "./cloud";
import { errorKind } from "./errors";
import { CLOUD_CACHE_PREFIX } from "./local";
import { TabChannel } from "./tabs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured.");
  client ??= createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

export const TABLES: Record<CollectionName, string> = {
  lines: "lines",
  tasks: "tasks",
  windows: "study_windows",
  sessions: "study_sessions",
  journeys: "journeys",
  tickets: "tickets",
};

/** Timestamp columns are normalised to `toISOString()` so string ordering stays valid. */
const TIMESTAMPS: Record<CollectionName, string[]> = {
  lines: ["createdAt"],
  tasks: ["createdAt", "updatedAt", "completedAt"],
  windows: [],
  sessions: ["plannedStart", "plannedEnd", "actualStart", "actualEnd", "resumedAt"],
  journeys: ["plannedDeparture", "plannedArrival", "startedAt", "completedAt", "stopEndsAt"],
  tickets: ["generatedAt"],
};

/**
 * Integer columns (see supabase/migrations). The engine works in fractional
 * minutes and seconds (a paused timer banks e.g. 754.318 s), and PostgREST
 * rejects a fraction for an integer column, failing the whole save.
 * `schema.test.ts` keeps this list in step with the migrations.
 */
export const INTEGER_COLUMNS: Record<CollectionName, string[]> = {
  lines: [],
  tasks: [
    "estimated_minutes",
    "remaining_minutes",
    "interest",
    "difficulty",
    "importance",
    "min_session_minutes",
    "max_session_minutes",
    "user_estimated_minutes",
    "trimmed_minutes",
  ],
  windows: ["day_of_week"],
  sessions: ["sequence", "planned_minutes", "work_minutes", "completed_minutes", "credited_minutes", "elapsed_seconds", "extended_minutes"],
  journeys: ["planned_minutes", "focused_minutes", "stations_planned", "stations_completed", "route_changes"],
  tickets: [],
};

/** Parent tables first so foreign keys resolve on insert; reverse for deletes. */
const WRITE_ORDER: CollectionName[] = ["lines", "tasks", "windows", "journeys", "sessions", "tickets"];

const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

export function toRow(name: CollectionName, entity: object): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(entity)) row[toSnake(k)] = v;
  for (const col of INTEGER_COLUMNS[name]) {
    const v = row[col];
    if (typeof v === "number") row[col] = Number.isFinite(v) ? Math.round(v) || 0 : 0;
  }
  // Never negative where the schema checks it.
  for (const col of ["remaining_minutes", "estimated_minutes", "trimmed_minutes"]) {
    if (typeof row[col] === "number" && (row[col] as number) < 0) row[col] = 0;
  }
  return row;
}

/** The profile row as stored (see `profileFromRow`). */
export function profileToRow(p: Profile): Record<string, unknown> {
  return {
    id: p.id,
    name: p.name,
    timezone: p.timezone,
    preferred_carriage: p.preferredCarriage,
    auto_tunnel: p.autoTunnel,
    locale: p.locale,
    onboarded_at: p.onboardedAt,
    learn_from_sessions: p.learnFromSessions,
    auto_adjust_estimates: p.autoAdjustEstimates,
    use_focus_history: p.useFocusHistory,
    short_stops: p.shortStops,
    sky_mode: p.skyMode ?? "local",
  };
}

function fromRow<T>(name: CollectionName, row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = v;
  for (const f of TIMESTAMPS[name]) if (typeof out[f] === "string") out[f] = new Date(out[f] as string).toISOString();
  if (name === "windows") {
    out.startTime = String(out.startTime).slice(0, 5);
    out.endTime = String(out.endTime).slice(0, 5);
  }
  return out as T;
}

function profileFromRow(row: Record<string, unknown>): Profile {
  return {
    id: row.id as string,
    name: (row.name as string) ?? "Traveller",
    timezone: (row.timezone as string) ?? "UTC",
    createdAt: new Date(row.created_at as string).toISOString(),
    preferredCarriage: (row.preferred_carriage as Profile["preferredCarriage"]) ?? "rain",
    autoTunnel: (row.auto_tunnel as boolean) ?? true,
    locale: ((row.locale as Profile["locale"]) ?? "en"),
    onboardedAt: row.onboarded_at ? new Date(row.onboarded_at as string).toISOString() : null,
    learnFromSessions: (row.learn_from_sessions as boolean) ?? true,
    autoAdjustEstimates: (row.auto_adjust_estimates as boolean) ?? true,
    useFocusHistory: (row.use_focus_history as boolean) ?? true,
    shortStops: (row.short_stops as boolean) ?? false,
    skyMode: row.sky_mode === "journey" ? "journey" : "local",
  };
}

/** Upserts and deletes go out in slices so one huge request can't time out. */
const CHUNK = 500;
const chunks = <T>(list: T[]) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));

interface PendingIds {
  profile: boolean;
  upserts: Partial<Record<CollectionName, string[]>>;
  deletes: Partial<Record<CollectionName, string[]>>;
}

interface OfflineCopy {
  data: NocturneData;
  /** Changes that never reached the server, by id (values are in `data`). */
  pending: PendingIds | null;
}

const idsOf = (c: ChangeSet): PendingIds => ({
  profile: !!c.profile,
  upserts: Object.fromEntries(Object.entries(c.upserts).map(([k, v]) => [k, v!.map((e) => e.id)])),
  deletes: c.deletes,
});

const changesFrom = (data: NocturneData, ids: PendingIds): ChangeSet =>
  resolveChanges(data, [
    {
      profile: ids.profile ? data.profile : null,
      upserts: Object.fromEntries(Object.entries(ids.upserts).map(([k, v]) => [k, v!.map((id) => ({ id }))])),
      deletes: ids.deletes,
    },
  ]);

export class SupabaseRepository implements Repository {
  readonly kind = "supabase" as const;
  /** Changes that failed to reach the server; sent again with the next save. */
  private pending: ChangeSet | null = null;
  private readonly tabs: TabChannel;

  constructor(
    private readonly userId: string,
    /** Told when Nocturne opened from the offline copy, or a queued change failed. */
    private readonly onLateError: (error: unknown) => void = () => {},
    private readonly client: () => SupabaseClient = getSupabase,
  ) {
    this.tabs = new TabChannel(`nocturne:tabs:${userId}`);
  }

  watch(listener: (data: NocturneData | null) => void): () => void {
    return this.tabs.watch(listener);
  }

  private get db() {
    return this.client();
  }

  private get cacheKey() {
    return `${CLOUD_CACHE_PREFIX}${this.userId}`;
  }

  hasPending(): boolean {
    return !!this.pending && !isEmptyChange(this.pending);
  }

  async load(): Promise<NocturneData | null> {
    let data: NocturneData | null;
    try {
      data = await this.fetchAll();
    } catch (e) {
      // Offline: open from the copy kept on this device; changes wait for the connection.
      const copy = errorKind(e) === "offline" ? this.readCopy() : null;
      if (!copy) throw e;
      const local = normalizeData(copy.data);
      this.pending = copy.pending ? changesFrom(local, copy.pending) : null;
      this.onLateError(e);
      return local;
    }
    if (!data) return null;
    // Changes made offline last time: lay them over what the server has, then send them.
    const copy = this.readCopy();
    if (copy?.pending) {
      const pending = changesFrom(normalizeData(copy.data), copy.pending);
      data = applyChanges(data, pending);
      this.pending = pending;
      try {
        await this.push(pending);
        this.pending = null;
      } catch (e) {
        this.onLateError(e);
      }
    }
    this.writeCopy(data);
    return data;
  }

  private async fetchAll(): Promise<NocturneData | null> {
    const { data: profileRow, error: profileError } = await this.db.from("profiles").select("*").eq("id", this.userId).maybeSingle();
    if (profileError) throw profileError;
    if (!profileRow) return null;

    const since = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10);
    const results = await Promise.all(
      COLLECTIONS.map(async (name) => {
        let query = this.db.from(TABLES[name]).select("*").eq("user_id", this.userId);
        if (name === "sessions" || name === "journeys") query = query.gte("date", since);
        const { data, error } = await query;
        if (error) throw error;
        return [name, (data ?? []).map((r) => fromRow(name, r))] as const;
      }),
    );
    const collections = Object.fromEntries(results) as Pick<NocturneData, CollectionName>;
    return normalizeData({ profile: profileFromRow(profileRow), ...collections });
  }

  async save(next: NocturneData, changes: ChangeSet): Promise<void> {
    const all = this.pending ? resolveChanges(next, [this.pending, changes]) : changes;
    try {
      await this.push(all);
      this.pending = null;
      this.tabs.post(next);
    } catch (e) {
      this.pending = all;
      throw e;
    } finally {
      this.writeCopy(next);
    }
  }

  private async push(changes: ChangeSet): Promise<void> {
    if (changes.profile) await this.saveProfile(changes.profile);
    for (const name of WRITE_ORDER) {
      const rows = changes.upserts[name];
      if (!rows?.length) continue;
      for (const slice of chunks(rows)) {
        const { error } = await this.db.from(TABLES[name]).upsert(slice.map((e) => toRow(name, e)));
        if (error) throw error;
      }
    }
    for (const name of [...WRITE_ORDER].reverse()) {
      const ids = changes.deletes[name];
      if (!ids?.length) continue;
      for (const slice of chunks(ids)) {
        const { error } = await this.db.from(TABLES[name]).delete().in("id", slice);
        if (error) throw error;
      }
    }
  }

  /**
   * Write everything first, then remove what is no longer there. A failure
   * part-way leaves the old data plus some of the new, never an empty account.
   */
  async replaceAll(next: NocturneData): Promise<void> {
    const upserts = Object.fromEntries(COLLECTIONS.map((n) => [n, next[n]]));
    await this.push({ profile: next.profile, upserts, deletes: {} });
    const deletes: ChangeSet["deletes"] = {};
    for (const name of COLLECTIONS) {
      const { data, error } = await this.db.from(TABLES[name]).select("id").eq("user_id", this.userId);
      if (error) throw error;
      const keep = new Set((next[name] as { id: string }[]).map((e) => e.id));
      const stale = ((data ?? []) as { id: string }[]).map((r) => r.id).filter((id) => !keep.has(id));
      if (stale.length) deletes[name] = stale;
    }
    await this.push({ profile: null, upserts: {}, deletes });
    this.pending = null;
    this.writeCopy(next);
    this.tabs.post(next);
  }

  private async saveProfile(p: Profile) {
    const { error } = await this.db.from("profiles").upsert(profileToRow(p));
    if (error) throw error;
  }

  private readCopy(): OfflineCopy | null {
    try {
      const raw = window.localStorage.getItem(this.cacheKey);
      const copy = raw ? (JSON.parse(raw) as OfflineCopy) : null;
      return copy?.data?.profile?.id === this.userId ? copy : null;
    } catch {
      return null;
    }
  }

  private writeCopy(data: NocturneData) {
    try {
      const copy: OfflineCopy = { data, pending: this.hasPending() ? idsOf(this.pending!) : null };
      window.localStorage.setItem(this.cacheKey, JSON.stringify(copy));
    } catch {
      /* no room or no storage: the app still works online */
    }
  }
}

export const supabaseBackend: CloudBackend = {
  kind: "supabase",
  async currentUser() {
    const { data } = await getSupabase().auth.getSession();
    const u = data.session?.user;
    return u ? { id: u.id, email: u.email ?? null, name: (u.user_metadata?.name as string | undefined) ?? null } : null;
  },
  async signIn(email, password) {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async signUp(name, email, password) {
    const { data, error } = await getSupabase().auth.signUp({ email, password, options: { data: { name } } });
    if (error) throw error;
    return data.session ? "signed-in" : "confirm-email";
  },
  async signOut() {
    await getSupabase().auth.signOut();
  },
  repository(userId, onLateError) {
    return new SupabaseRepository(userId, onLateError);
  },
};
