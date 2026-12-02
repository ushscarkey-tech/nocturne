/** A minimal window/document/localStorage for repository tests (vitest runs in node). */
export class MemoryStorage {
  private map = new Map<string, string>();
  /** Throw on writes: "quota" or "blocked". */
  fail: "quota" | "blocked" | null = null;
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    if (this.fail === "blocked") throw Object.assign(new Error("The operation is insecure."), { name: "SecurityError" });
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.fail === "blocked") throw Object.assign(new Error("The operation is insecure."), { name: "SecurityError" });
    if (this.fail === "quota") throw Object.assign(new Error("exceeded the quota"), { name: "QuotaExceededError" });
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
  keys() {
    return [...this.map.keys()];
  }
}

type Listener = (e: unknown) => void;

export function installFakeBrowser() {
  const storage = new MemoryStorage();
  const listeners = new Map<string, Set<Listener>>();
  const on = (type: string, fn: Listener) => (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn);
  const off = (type: string, fn: Listener) => listeners.get(type)?.delete(fn);
  const emit = (type: string, e: unknown) => listeners.get(type)?.forEach((fn) => fn(e));
  const doc = { visibilityState: "visible", addEventListener: on, removeEventListener: off };
  const win = { localStorage: storage, addEventListener: on, removeEventListener: off };
  Object.assign(globalThis, { window: win, document: doc });
  return {
    storage,
    /** What another tab's write looks like from here. */
    otherTabWrites(key: string, value: string | null) {
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
      emit("storage", { storageArea: storage, key, newValue: value });
    },
    becomeVisible() {
      doc.visibilityState = "visible";
      emit("visibilitychange", {});
    },
    uninstall() {
      delete (globalThis as Record<string, unknown>).window;
      delete (globalThis as Record<string, unknown>).document;
    },
  };
}
