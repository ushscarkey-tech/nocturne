import type { NocturneData } from "@/core/types";
import { parseSnapshot } from "./local";
import { COLLECTIONS } from "./repository";

/**
 * Backup files: everything the traveller has, as JSON, so local-only data has
 * a way back after a lost or damaged browser profile.
 */

const FORMAT = "nocturne-backup";

export interface BackupFile {
  format: typeof FORMAT;
  version: 1;
  exportedAt: string;
  data: NocturneData;
}

export function exportBackup(data: NocturneData, now = new Date()): string {
  const file: BackupFile = { format: FORMAT, version: 1, exportedAt: now.toISOString(), data };
  return JSON.stringify(file, null, 1);
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `nocturne-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

/**
 * Read a backup file. Accepts the wrapped format and a bare snapshot (what
 * the damaged-data screen downloads). Returns null when it isn't Nocturne data.
 */
export function parseBackup(text: string): NocturneData | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const inner = value && typeof value === "object" && (value as { format?: unknown }).format === FORMAT ? (value as BackupFile).data : value;
  const parsed = parseSnapshot(JSON.stringify(inner));
  return parsed.ok ? parsed.data : null;
}

/** The same data owned by another traveller id (a backup restored into an account). */
export function rekey(data: NocturneData, userId: string): NocturneData {
  if (data.profile.id === userId && COLLECTIONS.every((c) => (data[c] as { userId: string }[]).every((e) => e.userId === userId))) return data;
  const out = { ...data, profile: { ...data.profile, id: userId } } as NocturneData;
  for (const c of COLLECTIONS) (out as unknown as Record<string, unknown>)[c] = (data[c] as { userId: string }[]).map((e) => ({ ...e, userId }));
  return out;
}

/** Hand the traveller a file to save. */
export function downloadText(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Ask the traveller for a file and read it as text (null when cancelled). */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      file.text().then(resolve, () => resolve(null));
    };
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}
