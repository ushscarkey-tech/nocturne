import type { DateKey, FocusLevel } from "@/core/types";

const KEY = "nocturne:issued";

/** Tonight's ticket, out of the machine but not torn yet: it is still in hand after a reload. */
export interface Issued {
  by: string;
  date: DateKey;
  focus: FocusLevel;
}

export function readIssued(by: string, date: DateKey): Issued | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as Issued | null;
    return x && x.by === by && x.date === date && ["low", "steady", "sharp"].includes(x.focus) ? x : null;
  } catch {
    return null;
  }
}

export function writeIssued(x: Issued | null) {
  try {
    if (x) localStorage.setItem(KEY, JSON.stringify(x));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage is off: the ticket lasts as long as the page */
  }
}
