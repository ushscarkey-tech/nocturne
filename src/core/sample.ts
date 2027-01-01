import { SEED_TEXT } from "./seed-text";
import { addDays } from "./time";
import type { NocturneData, StudySession, StudyWindow, Task } from "./types";
import { defaultWindows } from "./seed";

const TITLES = new Set(Object.values(SEED_TEXT).flatMap((t) => Object.values(t)));
/** Sample records are stamped on the minute; nothing anyone adds by hand is. */
const onTheMinute = (at: string | null | undefined) => !!at && /:00(\.000)?Z$/.test(at);
const fromSample = (r: { title: string; createdAt: string }) => TITLES.has(r.title) && onTheMinute(r.createdAt);
/** Samples come without steps: one with a checklist has become the traveller's own. */
const sampleTask = (t: Task) => fromSample(t) && !t.steps?.length;
/** A ride from the sample week, which began and ended exactly on a minute. */
const sampleRide = (s: StudySession) => onTheMinute(s.actualStart) && onTheMinute(s.actualEnd);

/** Whether sample tasks, goals or rides were once loaded into this traveller's own data. */
export const hasSample = (data: NocturneData) => data.tasks.some(sampleTask) || data.lines.some(fromSample) || data.sessions.some(sampleRide);

const shape = (windows: StudyWindow[]) =>
  windows
    .map((w) => [w.dayOfWeek, w.specificDate, w.startTime, w.endTime, w.enabled, w.kind].join(" "))
    .sort()
    .join();

/** The one extra morning that came with the samples: at most seventeen days after the oldest of them was "written". */
function sampleWindow(data: NocturneData): StudyWindow | undefined {
  const first = [...data.tasks, ...data.lines]
    .filter(fromSample)
    .map((r) => r.createdAt.slice(0, 10))
    .sort()[0];
  if (!first) return undefined;
  const last = addDays(first, 18);
  return data.windows.find((w) => w.specificDate && w.specificDate > first && w.specificDate <= last && w.kind === "available" && w.startTime === "10:00" && w.endTime === "12:00");
}

/**
 * The data without the samples that used to be loaded into it: their tasks,
 * goals, rides and tickets go; anything the traveller added or renamed stays.
 * With nothing of their own left, setting up starts again.
 */
export function withoutSample(data: NocturneData): NocturneData {
  const goneTasks = new Set(data.tasks.filter(sampleTask).map((t) => t.id));
  const goneLines = new Set(data.lines.filter(fromSample).map((l) => l.id));
  const gone = (s: StudySession) => goneTasks.has(s.taskId) || sampleRide(s);
  const tasks = data.tasks.filter((t) => !goneTasks.has(t.id)).map((t) => (t.lineId && goneLines.has(t.lineId) ? { ...t, lineId: null } : t));
  const lines = data.lines.filter((l) => !goneLines.has(l.id));
  const sessions = data.sessions.filter((s) => !gone(s));
  // A night goes with its samples unless something of the traveller's own was ridden in it.
  const ridden = new Set(sessions.filter((s) => s.actualStart).map((s) => s.date));
  const emptied = new Set(data.sessions.filter((s) => gone(s) && !ridden.has(s.date)).map((s) => s.date));
  const journeys = data.journeys.filter((j) => !emptied.has(j.date));
  const kept = new Set(journeys.map((j) => j.id));
  const extra = sampleWindow(data);
  const windows = data.windows.filter((w) => w !== extra);
  const own = tasks.length > 0 || lines.length > 0 || sessions.length > 0 || shape(windows) !== shape(defaultWindows(""));
  return {
    ...data,
    profile: own ? data.profile : { ...data.profile, onboardedAt: null },
    tasks,
    lines,
    sessions,
    journeys,
    tickets: data.tickets.filter((t) => kept.has(t.journeyId)),
    windows,
  };
}
