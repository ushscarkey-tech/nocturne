"use client";

import { create } from "zustand";
import { routeOf } from "@/core/sessions";
import { serviceDate } from "@/core/time";
import type { DateKey, Message, NocturneData, RouteChange, StudySession } from "@/core/types";
import { describeSaveError } from "@/data/errors";
import { applyChanges, diffData, isEmptyChange, type ChangeSet, type Repository } from "@/data/repository";

export type SessionMode = "demo" | "cloud";

export interface Notice {
  id: number;
  headline: string;
  lines: string[];
  /** Translatable versions of headline/lines, rendered in the traveller's language when present. */
  headlineKey?: string;
  messages?: Message[];
  tone: "route" | "info" | "error";
}

/** Tonight's route just before the last adjustment, so the board can show what moved. */
export interface RouteMemo {
  at: string;
  date: DateKey;
  before: StudySession[];
  messages?: Message[];
  lines: string[];
}

/** The last completed or deleted task, and how things were before it. Kept in memory only. */
export interface Undo {
  kind: "complete" | "delete";
  taskId: string;
  title: string;
  at: string;
  before: NocturneData;
  routeMemo: RouteMemo | null;
}

/** Saved data that couldn't be read. Nothing was overwritten; the traveller chooses what happens. */
export interface Recovery {
  /** The unreadable text, offered as a download. */
  raw: string;
  /** Where a copy was kept on this device, or null when there was no room. */
  backupKey: string | null;
  /** The whole records that could still be read, if any. */
  salvaged: NocturneData | null;
}

interface StoreState {
  status: "idle" | "loading" | "ready" | "error" | "recovery";
  error: string | null;
  recovery: Recovery | null;
  mode: SessionMode | null;
  repo: Repository | null;
  data: NocturneData | null;
  notice: Notice | null;
  routeMemo: RouteMemo | null;
  /** What `undoLast()` would take back; null when nothing can be undone. Any other change clears it. */
  undo: Undo | null;
  syncError: string | null;
  saving: boolean;
  /** Looking around with example data, not the traveller's own. */
  sample: boolean;
}

interface StoreActions {
  /** `sample`: looking around with example data, kept apart from the traveller's own. */
  begin(mode: SessionMode, repo: Repository, sample?: boolean): void;
  ready(data: NocturneData): void;
  fail(message: string): void;
  /** Stop before touching damaged saved data, and ask the traveller. */
  recover(recovery: Recovery): void;
  /** Replace the dataset, persist the diff and optionally announce a route change. */
  commit(next: NocturneData, change?: RouteChange | null): void;
  /** Like `commit`, and remember how to take it back. */
  commitUndoable(next: NocturneData, change: RouteChange | null, what: Pick<Undo, "kind" | "taskId" | "title">): void;
  /** Take back the last completed or deleted task. False when there is nothing to undo. */
  undoLast(): boolean;
  clearUndo(): void;
  /**
   * Take data written elsewhere (another tab). Changes this tab hasn't saved
   * yet are replayed on top; `null` means the data was cleared there.
   */
  adopt(theirs: NocturneData | null): void;
  /** Send changes that failed to save (e.g. when the connection returns). */
  retrySync(): void;
  /** Persist first, then show: a failure leaves the current data in place and throws. */
  replaceAll(next: NocturneData): Promise<void>;
  notify(notice: Omit<Notice, "id">): void;
  dismissNotice(): void;
  reset(): void;
}

let noticeSeq = 0;
let queue: Promise<void> = Promise.resolve();
/** What the repository holds, as far as this tab knows; diffs are taken against it at save time. */
let saved: NocturneData | null = null;
/** Bumped whenever the session changes, so a save that finishes late is ignored. */
let epoch = 0;

export const useStore = create<StoreState & StoreActions>()((set, get) => ({
  status: "idle",
  error: null,
  recovery: null,
  mode: null,
  repo: null,
  data: null,
  notice: null,
  routeMemo: null,
  undo: null,
  syncError: null,
  saving: false,
  sample: false,

  begin(mode, repo, sample = false) {
    epoch += 1;
    saved = null;
    set({ status: "loading", mode, repo, sample, error: null, recovery: null, data: null, notice: null, routeMemo: null, undo: null, syncError: null });
  },

  ready(data) {
    saved = data;
    set({ status: "ready", data, error: null, recovery: null });
  },

  fail(message) {
    set({ status: "error", error: message });
  },

  recover(recovery) {
    saved = null;
    set({ status: "recovery", recovery, data: null });
  },

  commit(next, change) {
    const { data: prev, repo } = get();
    if (!prev || prev === next) return;
    set({ data: next, undo: null });
    if (change) {
      const date = serviceDate(new Date(change.at));
      const before = routeOf(prev.sessions, date).filter((x) => x.status === "planned" || x.status === "active");
      set({ routeMemo: { at: change.at, date, before, messages: change.messages, lines: change.lines } });
    }
    if (change)
      get().notify({
        headline: change.headline,
        lines: change.lines,
        headlineKey: "change.headline",
        messages: change.messages,
        tone: "route",
      });
    if (repo) flush();
  },

  commitUndoable(next, change, what) {
    const { data: before, routeMemo } = get();
    if (!before || before === next) return;
    get().commit(next, change);
    set({ undo: { ...what, at: new Date().toISOString(), before, routeMemo } });
  },

  undoLast() {
    const { undo } = get();
    if (!undo) return false;
    get().commit(undo.before);
    set({ routeMemo: undo.routeMemo, notice: null });
    return true;
  },

  clearUndo() {
    if (get().undo) set({ undo: null });
  },

  adopt(theirs) {
    const { data, status } = get();
    if (status !== "ready" || !data) return;
    if (theirs === null) {
      get().reset();
      return;
    }
    const unsaved = saved && data !== saved ? diffData(saved, data) : null;
    saved = theirs;
    if (unsaved && !isEmptyChange(unsaved)) {
      set({ data: applyChanges(theirs, unsaved), undo: null });
      flush();
    } else set({ data: theirs, undo: null });
  },

  retrySync() {
    flush();
  },

  async replaceAll(next) {
    const { repo } = get();
    const run = queue.then(() => repo?.replaceAll(next));
    queue = run.catch(() => {});
    await run;
    saved = next;
    set({ data: next, syncError: null, undo: null });
  },

  notify(notice) {
    set({ notice: { ...notice, id: ++noticeSeq } });
  },

  dismissNotice() {
    set({ notice: null });
  },

  reset() {
    epoch += 1;
    saved = null;
    set({ status: "idle", error: null, recovery: null, mode: null, repo: null, sample: false, data: null, notice: null, routeMemo: null, undo: null, syncError: null });
  },
}));

/**
 * Save whatever changed since the last successful save. Diffs are taken here,
 * not per commit, so a failed save is simply included in the next one.
 */
function flush() {
  queue = queue.then(async () => {
    const { repo, data: next } = useStore.getState();
    if (!repo || !next || !saved) return;
    const base = saved;
    const changes = diffData(base, next);
    if (isEmptyChange(changes) && !repo.hasPending?.()) {
      saved = next;
      return;
    }
    const at = epoch;
    useStore.setState({ saving: true });
    try {
      const stored = await repo.save(next, changes);
      if (at !== epoch) return;
      if (stored) {
        // Another tab wrote first: show the combined result, keeping anything newer from here.
        const current = useStore.getState().data ?? next;
        saved = stored;
        // The state to go back to no longer covers the other tab's edits.
        useStore.setState({ data: current === next ? stored : applyChanges(stored, diffData(next, current)), undo: null });
      } else saved = next;
      useStore.setState({ syncError: null });
    } catch (e) {
      if (at === epoch) useStore.setState({ syncError: describeSaveError(e, next.profile.locale) });
      return;
    } finally {
      useStore.setState({ saving: false });
    }
    if (useStore.getState().data !== saved) flush();
  });
}

/** Resolves once every change made so far has been handed to the repository, retries included. */
export async function settled() {
  for (let last: unknown = null; last !== queue; ) await (last = queue);
}

/** Changes on screen that the repository has not taken (full storage, a refused write). */
export function unsaved(): ChangeSet | null {
  const { data } = useStore.getState();
  if (!saved || !data || data === saved) return null;
  const changes = diffData(saved, data);
  return isEmptyChange(changes) ? null : changes;
}

/** Selector helper for components that only render once data is loaded. */
export function useData(): NocturneData {
  const data = useStore((s) => s.data);
  if (!data) throw new Error("useData called before data was ready");
  return data;
}
