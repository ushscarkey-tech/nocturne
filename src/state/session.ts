"use client";

import { newId } from "@/core/ids";
import { createEmptyData, defaultWindows } from "@/core/seed";
import { detectLocale } from "@/i18n";
import { COLLECTIONS } from "@/data/repository";
import { PROFILE_DEFAULTS, type NocturneData } from "@/core/types";
import { parseBackup, rekey } from "@/data/backup";
import { cloudKind, getCloud, isCloudConfigured } from "@/data/cloud";
import { describeLoadError, describeSaveError } from "@/data/errors";
import { clearCloudCaches, CorruptDataError, LocalRepository, storageAvailable } from "@/data/local";
import { MemoryRepository } from "@/data/memory";
import { ensureToday } from "./actions";
import { useStore } from "./store";

const MODE_KEY = "nocturne:mode";

function readMode(): string | null {
  try {
    return window.localStorage.getItem(MODE_KEY);
  } catch {
    return null;
  }
}

/**
 * "cloud" once someone has signed in on this browser; anything else means
 * the data lives here. Accounts are optional: nobody meets a login wall.
 */
function writeMode(mode: "cloud" | "demo" | null) {
  try {
    if (mode) window.localStorage.setItem(MODE_KEY, mode);
    else window.localStorage.removeItem(MODE_KEY);
  } catch {
    /* storage unavailable */
  }
}

export type BootResult = "ready" | "login";

let booting: Promise<BootResult> | null = null;

/** Load the traveller's data once per page lifetime. */
export function bootstrap(): Promise<BootResult> {
  const { status } = useStore.getState();
  if (status === "ready") return Promise.resolve("ready");
  booting ??= doBootstrap().finally(() => {
    booting = null;
  });
  return booting;
}

/** Leftovers of the old presenter demo mode: its flag and its sample night. */
function clearPresenterLeftovers() {
  try {
    window.localStorage.removeItem("nocturne:presenting");
    window.sessionStorage.removeItem("nocturne:sky-override");
  } catch {
    /* storage unavailable */
  }
  new LocalRepository("present").clear();
}

/** An empty traveller for this browser; the welcome guide sets things up. */
function emptyLocalData(): NocturneData {
  return createEmptyData({
    id: newId(),
    name: "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    createdAt: new Date().toISOString(),
    preferredCarriage: "rain",
    autoTunnel: true,
    ...PROFILE_DEFAULTS,
    locale: detectLocale(),
  });
}

async function doBootstrap(): Promise<BootResult> {
  const store = useStore.getState();
  clearPresenterLeftovers();
  try {
    const useCloud = isCloudConfigured && readMode() === "cloud";
    if (useCloud) {
      const cloud = await getCloud();
      const user = await cloud.currentUser();
      // Signed out elsewhere or expired: ask again (with a way to carry on locally).
      if (!user) return "login";
      const repo = cloud.repository(user.id, (error) =>
        useStore.setState({ syncError: describeSaveError(error, useStore.getState().data?.profile.locale) }),
      );
      store.begin("cloud", repo);
      let data: NocturneData | null = await repo.load();
      if (!data) {
        // First sign-in: bring along what this browser already holds, or start fresh.
        const local = await localDataFor(user.id, user.name);
        data =
          local ??
          createEmptyData({
            id: user.id,
            name: user.name ?? user.email?.split("@")[0] ?? "",
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            createdAt: new Date().toISOString(),
            preferredCarriage: "rain",
            autoTunnel: true,
            ...PROFILE_DEFAULTS,
            locale: detectLocale(),
          });
        await repo.replaceAll(data);
        // It lives in the account now: never copy it into another one.
        if (local) new LocalRepository("demo").markMigrated(user.id);
      } else if (data.windows.length === 0 && data.tasks.length === 0 && data.journeys.length === 0) {
        // Start with sensible Service Time.
        const windows = defaultWindows(user.id);
        data = { ...data, windows };
        await repo.save(data, { profile: null, upserts: { windows }, deletes: {} });
      }
      useStore.getState().ready(data);
    } else if (!storageAvailable()) {
      // The browser refuses storage: work from memory, with a banner saying nothing is kept.
      const repo = new MemoryRepository();
      store.begin("demo", repo);
      const data = emptyLocalData();
      await repo.replaceAll(data);
      useStore.getState().ready(data);
    } else {
      const repo = new LocalRepository("demo");
      store.begin("demo", repo);
      let data: NocturneData | null;
      try {
        data = await repo.load();
      } catch (e) {
        // Unreadable saved data: a copy is kept and nothing is written until the traveller chooses.
        if (e instanceof CorruptDataError) {
          useStore.getState().recover({ raw: e.raw, backupKey: e.backupKey, salvaged: e.salvaged });
          return "ready";
        }
        throw e;
      }
      let firstWrite: unknown = null;
      if (!data) {
        // A first visit starts empty; the welcome guide sets things up.
        data = emptyLocalData();
        await repo.replaceAll(data).catch((e: unknown) => {
          firstWrite = e;
        });
      }
      useStore.getState().ready(data);
      // Full storage: carry on, with the "Not saved" notice; the next change tries again.
      if (firstWrite) useStore.setState({ syncError: describeSaveError(firstWrite, data.profile.locale) });
    }
    ensureToday();
    return "ready";
  } catch (e) {
    useStore.getState().fail(describeLoadError(e, detectLocale()));
    return "ready";
  }
}

/**
 * From the damaged-data screen: keep what could be read (`salvaged`), or start
 * over on this device. Either way the damaged copy stays where it was kept.
 */
export async function recoverLocal(choice: "salvaged" | "fresh") {
  const repo = new LocalRepository("demo");
  const { recovery } = useStore.getState();
  // One more try at keeping a copy, in case there was no room the first time.
  if (recovery && !recovery.backupKey) repo.backup(recovery.raw);
  const data = (choice === "salvaged" && recovery?.salvaged) || emptyLocalData();
  useStore.getState().begin("demo", repo);
  await repo.replaceAll(data);
  useStore.getState().ready(data);
  ensureToday();
}

/**
 * Restore a backup file over what this browser or account holds.
 * Returns false when the text isn't a Nocturne backup.
 */
export async function restoreBackup(text: string): Promise<boolean> {
  const parsed = parseBackup(text);
  if (!parsed) return false;
  const state = useStore.getState();
  if (state.status === "recovery") {
    const repo = new LocalRepository("demo");
    state.begin("demo", repo);
    await repo.replaceAll(parsed);
    useStore.getState().ready(parsed);
  } else {
    const owner = state.data?.profile.id;
    const data = owner ? rekey(parsed, owner) : parsed;
    await state.replaceAll(data);
  }
  ensureToday();
  return true;
}

/** Ask the browser not to evict Nocturne's storage under pressure (it holds the only copy of local data). */
export function persistStorage() {
  try {
    void navigator.storage
      ?.persisted?.()
      .then((already) => (already ? true : navigator.storage.persist()))
      .catch(() => {});
  } catch {
    /* not supported */
  }
}

export function enterDemo() {
  writeMode("demo");
  useStore.getState().reset();
}

/** The browser's own data, re-keyed to a cloud account — only if it holds anything. */
async function localDataFor(userId: string, name: string | null): Promise<NocturneData | null> {
  const repo = new LocalRepository("demo");
  // Already copied into an account, or left behind by someone who signed out: not this account's.
  if (!storageAvailable() || !repo.importable()) return null;
  const local = await repo.load().catch(() => null);
  if (!local || (local.tasks.length === 0 && local.journeys.length === 0 && !local.profile.onboardedAt)) return null;
  const rekey = <T extends { userId: string }>(list: T[]) => list.map((e) => ({ ...e, userId }));
  const data = { ...local, profile: { ...local.profile, id: userId, name: local.profile.name || name || "" } } as NocturneData;
  for (const c of COLLECTIONS) (data as unknown as Record<string, unknown>)[c] = rekey(local[c] as { userId: string }[]);
  return data;
}

export async function signIn(email: string, password: string) {
  await (await getCloud()).signIn(email, password);
  writeMode("cloud");
  useStore.getState().reset();
}

export async function signUp(name: string, email: string, password: string): Promise<"signed-in" | "confirm-email"> {
  const result = await (await getCloud()).signUp(name, email, password);
  if (result === "signed-in") writeMode("cloud");
  useStore.getState().reset();
  return result;
}

export async function signInWithGoogle() {
  const cloud = await getCloud();
  if (!cloud.signInWithGoogle) throw new Error("auth.errorProviderOff");
  await cloud.signInWithGoogle();
  writeMode("cloud");
  useStore.getState().reset();
}

export async function resetPassword(email: string) {
  if (!email.trim()) throw new Error("auth.resetNeedEmail");
  const cloud = await getCloud();
  if (!cloud.resetPassword) throw new Error("auth.errorDefault");
  await cloud.resetPassword(email.trim());
}

/** The signed-in traveller's session credential, for connecting Claude; null when not signed in. */
export async function connectToken(): Promise<string | null> {
  if (!isCloudConfigured || readMode() !== "cloud") return null;
  const cloud = await getCloud();
  if (!(await cloud.currentUser())) return null;
  return (await cloud.sessionToken?.()) ?? null;
}

/** Where Claude's connector lives (the MCP server), if one is set up. */
export const MCP_URL = (process.env.NEXT_PUBLIC_MCP_URL ?? "").replace(/\/$/, "");

/** Whether this backend offers Google sign-in (known without loading it). */
export const hasGoogleSignIn = cloudKind === "firebase";

export async function signOut() {
  const { mode, data } = useStore.getState();
  if (mode === "cloud") await (await getCloud()).signOut();
  writeMode(null);
  // Nothing of this account stays readable on the device, and nothing on the
  // device slips into the next account that signs in here.
  clearCloudCaches();
  if (mode === "cloud") new LocalRepository("demo").releaseAfterSignOut(data?.profile.id ?? null);
  useStore.getState().reset();
}

/** Wipe the demo traveller and start over with fresh sample data. */
export async function resetDemo() {
  const repo = new LocalRepository("demo");
  repo.clear();
  useStore.getState().reset();
  await bootstrap();
}

export { isCloudConfigured };
