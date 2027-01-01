import { SEED_TEXT } from "./seed-text";
import type { NocturneData } from "./types";

const TITLES = new Set(Object.values(SEED_TEXT).flatMap((t) => Object.values(t)));
/** Sample records are stamped on the minute; nothing anyone adds by hand is. */
const onTheMinute = (at: string | null | undefined) => !!at && /:00(\.000)?Z$/.test(at);
const fromSample = (r: { title: string; createdAt: string }) => TITLES.has(r.title) && onTheMinute(r.createdAt);

/** Whether sample tasks or goals were once loaded into this traveller's own data. */
export const hasSample = (data: NocturneData) => data.tasks.some(fromSample) || data.lines.some(fromSample);

/**
 * The data without the samples that used to be loaded into it: their tasks,
 * goals, rides and tickets go; anything the traveller added or renamed stays.
 * With nothing of their own left, setting up starts again.
 */
export function withoutSample(data: NocturneData): NocturneData {
  const goneTasks = new Set(data.tasks.filter(fromSample).map((t) => t.id));
  const goneLines = new Set(data.lines.filter(fromSample).map((l) => l.id));
  const tasks = data.tasks.filter((t) => !goneTasks.has(t.id)).map((t) => (t.lineId && goneLines.has(t.lineId) ? { ...t, lineId: null } : t));
  const lines = data.lines.filter((l) => !goneLines.has(l.id));
  const sessions = data.sessions.filter((s) => !goneTasks.has(s.taskId));
  const ridden = new Set(sessions.map((s) => s.date));
  const emptied = new Set(data.sessions.filter((s) => goneTasks.has(s.taskId) && !ridden.has(s.date)).map((s) => s.date));
  const journeys = data.journeys.filter((j) => !emptied.has(j.date));
  const kept = new Set(journeys.map((j) => j.id));
  return {
    ...data,
    profile: tasks.length || lines.length ? data.profile : { ...data.profile, onboardedAt: null },
    tasks,
    lines,
    sessions,
    journeys,
    tickets: data.tickets.filter((t) => kept.has(t.journeyId)),
    // The one extra Saturday that came with them.
    windows: data.windows.filter((w) => !(w.specificDate && w.kind === "available" && w.startTime === "10:00" && w.endTime === "12:00")),
  };
}
