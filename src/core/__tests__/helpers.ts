import * as ops from "../ops";
import { createEmptyData } from "../seed";
import { PROFILE_DEFAULTS, type NocturneData, type StudyWindow } from "../types";

/** Saturday, Sep 26 2026, local time. */
export const at = (h: number, m = 0, day = 26) => new Date(2026, 8, day, h, m);
export const TODAY = "2026-09-26";

export const evenings = (start: string, end: string, days = [0, 1, 2, 3, 4, 5, 6]): StudyWindow[] =>
  days.map((d) => ({ id: `w${d}-${start}`, userId: "u", dayOfWeek: d, specificDate: null, startTime: start, endTime: end, recurring: true, enabled: true, kind: "available" }));

export const only = (date: string, start: string, end: string, kind: "available" | "blocked" = "available"): StudyWindow => ({
  id: `o${date}-${start}`,
  userId: "u",
  dayOfWeek: null,
  specificDate: date,
  startTime: start,
  endTime: end,
  recurring: false,
  enabled: true,
  kind,
});

export function traveller(windows: StudyWindow[]): NocturneData {
  const profile = { id: "u", name: "T", timezone: "UTC", createdAt: at(7).toISOString(), preferredCarriage: "rain" as const, autoTunnel: true, ...PROFILE_DEFAULTS };
  return { ...createEmptyData(profile), windows };
}

export const draft = (title: string, minutes: number, over: Partial<ops.TaskDraft> = {}): ops.TaskDraft => ({
  title,
  description: "",
  deadline: TODAY,
  estimatedMinutes: minutes,
  interest: 3,
  difficulty: 3,
  importance: 3,
  splittable: true,
  minSessionMinutes: 25,
  maxSessionMinutes: 60,
  recurrence: null,
  lineId: null,
  ...over,
});

export const add = (d: NocturneData, title: string, minutes: number, over: Partial<ops.TaskDraft> = {}, now = at(13)) => ops.addTask(d, draft(title, minutes, over), now).data;
export const byTitle = (d: NocturneData, title: string) => d.tasks.find((t) => t.title === title)!;
