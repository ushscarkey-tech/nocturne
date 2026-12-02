import { normalizeData, type NocturneData } from "@/core/types";
import { errorKind } from "./errors";
import { applyChanges, COLLECTIONS, type ChangeSet, type Repository } from "./repository";

const VERSION = 1;
/** Damaged copies kept per namespace; older ones make room for newer. */
const MAX_BACKUPS = 3;

export function localKey(namespace = "demo"): string {
  return `nocturne:v${VERSION}:${namespace}`;
}

/** Prefix of the per-account copies the cloud backends keep for offline use. */
export const CLOUD_CACHE_PREFIX = `nocturne:v${VERSION}:cloud:`;

/**
 * Whether this browser lets Nocturne keep anything at all. Safari with "Block
 * all cookies", blocked site data and some in-app webviews throw on access.
 * Storage that is merely full still reads fine, so it counts as available.
 */
export function storageAvailable(): boolean {
  try {
    const s = window.localStorage;
    s.setItem("nocturne:probe", "1");
    s.removeItem("nocturne:probe");
    return true;
  } catch (e) {
    return errorKind(e) === "storageFull";
  }
}

/** The saved snapshot exists but can't be read. Nothing has been overwritten. */
export class CorruptDataError extends Error {
  constructor(
    readonly raw: string,
    /** Where a copy of `raw` was kept, or null when there was no room for one. */
    readonly backupKey: string | null,
    /** Whatever could be read from it (whole records only), for the traveller to accept or not. */
    readonly salvaged: NocturneData | null = null,
  ) {
    super("Saved data could not be read.");
    this.name = "CorruptDataError";
  }
}

export type ParsedSnapshot = { ok: true; data: NocturneData; repaired: boolean } | { ok: false };

/**
 * Read a stored snapshot. A torn write (truncated JSON) or a value without a
 * profile is unreadable; missing collections are repaired (made empty).
 */
export function parseSnapshot(raw: string): ParsedSnapshot {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false };
  const v = value as Record<string, unknown>;
  const profile = v.profile as { id?: unknown } | undefined;
  if (!profile || typeof profile !== "object" || typeof profile.id !== "string") return { ok: false };
  const repaired = COLLECTIONS.some((c) => !Array.isArray(v[c]));
  try {
    return { ok: true, data: normalizeData(v as unknown as NocturneData), repaired };
  } catch {
    return { ok: false };
  }
}

/**
 * Read as much as possible of a snapshot cut short by a torn write. The text
 * is cut back to the last point between whole records (top level, or between
 * the entries of a collection) and the open brackets are closed. Records are
 * kept whole or not at all, so nothing half-written reaches the app.
 */
export function salvageSnapshot(raw: string): NocturneData | null {
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  let cut = -1;
  let cutStack = "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{" || c === "[") stack.push(c);
    else if (c === "}" || c === "]") {
      stack.pop();
      if (stack.length === 0) return null; // complete, so not truncated: something else is wrong
      if (stack.length <= 2) {
        cut = i + 1;
        cutStack = stack.join("");
      }
    } else if (c === "," && (stack.length === 1 || (stack.length === 2 && stack[1] === "["))) {
      cut = i;
      cutStack = stack.join("");
    }
  }
  if (cut < 0 || raw[0] !== "{") return null;
  const closers = [...cutStack].reverse().map((b) => (b === "{" ? "}" : "]")).join("");
  const parsed = parseSnapshot(raw.slice(0, cut) + closers);
  return parsed.ok ? parsed.data : null;
}

interface Meta {
  /** The account this snapshot was copied into (it now lives there). */
  migratedTo?: string;
  /** Left behind by an account that signed out: never copied into another account on its own. */
  heldBy?: string;
  at: string;
}

/** Browser storage for the traveller without an account (and offline-first development). */
export class LocalRepository implements Repository {
  readonly kind = "local" as const;
  readonly key: string;
  /** The raw value this tab last read or wrote, to notice other tabs' writes. */
  private lastRaw: string | null = null;

  constructor(namespace = "demo") {
    this.key = localKey(namespace);
  }

  private get metaKey() {
    return `${this.key}:meta`;
  }

  private get backupPrefix() {
    return `${this.key}:corrupt:`;
  }

  async load(): Promise<NocturneData | null> {
    const raw = window.localStorage.getItem(this.key);
    if (!raw) {
      this.lastRaw = null;
      return null;
    }
    const parsed = parseSnapshot(raw);
    if (!parsed.ok) throw new CorruptDataError(raw, this.backup(raw), salvageSnapshot(raw));
    // Repaired data is fine to use, but keep the original in case something was lost.
    if (parsed.repaired) this.backup(raw);
    this.lastRaw = raw;
    return parsed.data;
  }

  async save(next: NocturneData, changes: ChangeSet): Promise<NocturneData | void> {
    const current = window.localStorage.getItem(this.key);
    if (current && current !== this.lastRaw) {
      // Another tab wrote since this one last looked: replay this change on top.
      const theirs = parseSnapshot(current);
      if (theirs.ok) {
        const merged = applyChanges(theirs.data, changes);
        this.write(merged);
        return merged;
      }
      this.backup(current);
    }
    this.write(next);
  }

  async replaceAll(next: NocturneData): Promise<void> {
    this.write(next);
  }

  watch(listener: (data: NocturneData | null) => void): () => void {
    const take = (raw: string | null) => {
      if (raw === this.lastRaw) return;
      if (raw === null) {
        this.lastRaw = null;
        listener(null);
        return;
      }
      const parsed = parseSnapshot(raw);
      // A half-written value from another tab: ignore it; the next write replaces it.
      if (!parsed.ok) return;
      this.lastRaw = raw;
      listener(parsed.data);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea === window.localStorage && e.key === this.key) take(e.newValue);
      // localStorage.clear() in another tab
      else if (e.key === null) take(window.localStorage.getItem(this.key));
    };
    // Belt and braces for missed events (a tab restored from the back/forward cache, a suspended PWA).
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      try {
        take(window.localStorage.getItem(this.key));
      } catch {
        /* storage unavailable */
      }
    };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }

  clear(): void {
    try {
      window.localStorage.removeItem(this.key);
      window.localStorage.removeItem(this.metaKey);
    } catch {
      /* storage unavailable */
    }
    this.lastRaw = null;
  }

  /** The raw text of the newest damaged copy kept on this device, if any. */
  latestBackup(): { key: string; raw: string } | null {
    const key = this.backupKeys().at(-1);
    if (!key) return null;
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? null : { key, raw };
    } catch {
      return null;
    }
  }

  /** Keep a copy of a value that couldn't be read, before anything replaces it. */
  backup(raw: string): string | null {
    try {
      const latest = this.latestBackup();
      if (latest?.raw === raw) return latest.key;
      const key = `${this.backupPrefix}${Date.now()}`;
      try {
        window.localStorage.setItem(key, raw);
      } catch (e) {
        // Make room by dropping the oldest copies, then try once more.
        if (errorKind(e) !== "storageFull") throw e;
        for (const old of this.backupKeys()) window.localStorage.removeItem(old);
        window.localStorage.setItem(key, raw);
      }
      for (const old of this.backupKeys().slice(0, -MAX_BACKUPS)) window.localStorage.removeItem(old);
      return key;
    } catch {
      return null;
    }
  }

  private backupKeys(): string[] {
    try {
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k?.startsWith(this.backupPrefix)) keys.push(k);
      }
      return keys.sort((a, b) => Number(a.slice(this.backupPrefix.length)) - Number(b.slice(this.backupPrefix.length)));
    } catch {
      return [];
    }
  }

  private meta(): Meta | null {
    try {
      return JSON.parse(window.localStorage.getItem(this.metaKey) ?? "null") as Meta | null;
    } catch {
      return null;
    }
  }

  private setMeta(meta: Meta) {
    try {
      window.localStorage.setItem(this.metaKey, JSON.stringify(meta));
    } catch {
      /* storage unavailable */
    }
  }

  /** The snapshot was copied into this account; it should not be copied anywhere else. */
  markMigrated(userId: string) {
    this.setMeta({ migratedTo: userId, at: new Date().toISOString() });
  }

  /** Whether a first sign-in may bring this snapshot along into the new account. */
  importable(): boolean {
    const m = this.meta();
    return !m?.migratedTo && !m?.heldBy;
  }

  /**
   * On sign-out: a snapshot already copied into the account is removed from
   * the device (it is safe in the cloud); any other is kept for this device
   * but never handed to the next account that signs in here.
   */
  releaseAfterSignOut(userId: string | null) {
    if (this.meta()?.migratedTo) {
      this.clear();
      return;
    }
    try {
      if (window.localStorage.getItem(this.key) !== null) this.setMeta({ heldBy: userId ?? "unknown", at: new Date().toISOString() });
    } catch {
      /* storage unavailable */
    }
  }

  private write(data: NocturneData) {
    const raw = JSON.stringify(data);
    window.localStorage.setItem(this.key, raw);
    this.lastRaw = raw;
  }
}

/** Remove every account's offline copy (on sign-out, so the next person can't see it). */
export function clearCloudCaches() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(CLOUD_CACHE_PREFIX)) keys.push(k);
    }
    for (const k of keys) window.localStorage.removeItem(k);
  } catch {
    /* storage unavailable */
  }
}
