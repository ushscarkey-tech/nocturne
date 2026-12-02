"use client";

import { useEffect } from "react";
import { watchInstall } from "@/lib/install";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** Optional build version for hosts that don't stamp sw.js (the Pages workflow does); a new value installs a new worker. */
const VERSION = process.env.NEXT_PUBLIC_SW_VERSION ?? "";
const RELOADED_KEY = "nocturne:chunk-reload";

/**
 * After a deploy, a tab that was already open asks for code-split chunks
 * that are gone. Reload once to pick up the new build; the timestamp stops a
 * loop if the chunk is missing for some other reason.
 */
function isChunkError(reason: unknown): boolean {
  const e = (reason ?? {}) as { name?: unknown; message?: unknown };
  return (
    e.name === "ChunkLoadError" ||
    /ChunkLoadError|Loading (CSS )?chunk [\w/.-]+ failed|Failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
      String(e.message ?? reason ?? ""),
    )
  );
}

function reloadOnce() {
  try {
    const last = Number(window.sessionStorage.getItem(RELOADED_KEY) ?? 0);
    if (Date.now() - last < 60_000) return;
    window.sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
  } catch {
    return; // without storage there is no way to avoid a reload loop
  }
  window.location.reload();
}

/** Registers the service worker (production only) and starts listening for the install prompt. */
export function ServiceWorker() {
  useEffect(() => {
    watchInstall();
    const onError = (e: ErrorEvent) => isChunkError(e.error ?? e.message) && reloadOnce();
    const onRejection = (e: PromiseRejectionEvent) => isChunkError(e.reason) && reloadOnce();
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const url = `${BASE}/sw.js${VERSION ? `?v=${encodeURIComponent(VERSION)}` : ""}`;
      navigator.serviceWorker.register(url, { scope: `${BASE}/` }).catch(() => {});
    }
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
