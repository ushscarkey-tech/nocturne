import type { Locale } from "@/core/types";
import en from "@/i18n/en/shell";
import ja from "@/i18n/ja/shell";
import ko from "@/i18n/ko/shell";
import zh from "@/i18n/zh/shell";

/**
 * Saving and loading fail for a handful of reasons a traveller can act on.
 * Raw `Error.message`s are technical English, so they are mapped to one of
 * these and shown in the traveller's language. (The dictionaries are imported
 * directly because `@/i18n` depends on the store, which uses this module.)
 */
export type ErrorKind = "storageFull" | "storageBlocked" | "offline" | "denied" | "save";

const DICTIONARIES: Record<Locale, Partial<Record<keyof typeof en, string>>> = { en, ko, ja, zh };

export function errorKind(e: unknown): ErrorKind {
  const err = (e ?? {}) as { name?: unknown; code?: unknown; message?: unknown };
  const name = String(err.name ?? "");
  const code = String(err.code ?? "");
  const message = String(err.message ?? "");
  if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || code === "22" || /quota/i.test(message)) return "storageFull";
  if (name === "SecurityError" || /insecure|access is denied for this document/i.test(message)) return "storageBlocked";
  if (
    (typeof navigator !== "undefined" && navigator.onLine === false) ||
    code === "unavailable" ||
    /failed to fetch|networkerror|network request failed|load failed|fetch failed|offline/i.test(message)
  )
    return "offline";
  if (code === "permission-denied" || code === "unauthenticated" || code === "42501" || code === "PGRST301" || /permission|jwt|row-level security/i.test(message))
    return "denied";
  return "save";
}

function fallbackLocale(): Locale {
  try {
    const saved = window.localStorage.getItem("nocturne:locale");
    if (saved && saved in DICTIONARIES) return saved as Locale;
  } catch {
    /* storage unavailable */
  }
  const nav = typeof navigator !== "undefined" ? navigator.language.slice(0, 2) : "en";
  return (["ko", "ja", "zh"].includes(nav) ? nav : "en") as Locale;
}

export function shellText(key: keyof typeof en, locale?: Locale | null): string {
  const l = locale && locale in DICTIONARIES ? locale : fallbackLocale();
  return DICTIONARIES[l][key] ?? en[key];
}

/** A short, translated reason for a failed save ("Not saved · {reason}"). */
export function describeSaveError(e: unknown, locale?: Locale | null): string {
  const kind = errorKind(e);
  if (kind === "save") console.warn("[nocturne] save failed:", e);
  return shellText(`shell.error.${kind}`, locale);
}

/** A translated sentence for a failed start-up (shown on the Signal Lost screen). */
export function describeLoadError(e: unknown, locale?: Locale | null): string {
  const kind = errorKind(e);
  console.warn("[nocturne] could not load:", e);
  if (kind === "offline") return shellText("shell.error.loadOffline", locale);
  if (kind === "denied") return shellText("shell.error.loadDenied", locale);
  return shellText("shell.error.load", locale);
}
