"use client";

import { useEffect } from "react";

/**
 * Keep the screen awake while a station is being ridden: a phone that goes
 * dark also stops the timer, the sound and the arrival chime. The browser
 * drops the lock whenever the page is hidden, so it is taken again on return.
 */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const take = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (gone) void next.release();
        else lock = next;
      } catch {
        /* battery saver, or not allowed here */
      }
    };
    void take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}

/** Show something in the tab's title for as long as it applies (the time left, seen from another tab). */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    if (title === null) return;
    const before = document.title;
    return () => {
      document.title = before;
    };
    // Only restore when it stops applying, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title === null]);
  useEffect(() => {
    if (title !== null) document.title = title;
  }, [title]);
}
