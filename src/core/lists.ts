/** Which heading a task stands under in the task list. One rule for every screen. */
import { awaitingConfirmation } from "./journey";
import { routeOf } from "./sessions";
import type { DateKey, StudySession, Task } from "./types";

export interface TaskGroups {
  /** No estimate yet. */
  inbox: Task[];
  /** On tonight's route, due (or overdue), or waiting to be confirmed as finished. */
  today: Task[];
  upcoming: Task[];
  someday: Task[];
  done: Task[];
}

const byDeadline = (a: Task, b: Task) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || b.importance - a.importance;

/**
 * "Today" is what tonight actually holds: a repeating task that is already
 * done tonight, or that has no station, waits under Upcoming.
 */
export function groupTasks(tasks: Task[], sessions: StudySession[], today: DateKey): TaskGroups {
  const tonight = new Set(
    routeOf(sessions, today)
      .filter((s) => s.status === "planned" || s.status === "active")
      .map((s) => s.taskId),
  );
  const out: TaskGroups = { inbox: [], today: [], upcoming: [], someday: [], done: [] };
  for (const t of tasks) {
    if (t.status === "archived") continue;
    if (t.status === "done") out.done.push(t);
    else if (t.recurrence && t.deadline && t.deadline < today) out.done.push(t);
    else if (t.status === "inbox") out.inbox.push(t);
    else if (tonight.has(t.id) || awaitingConfirmation(t) || (!t.recurrence && t.deadline && t.deadline <= today)) out.today.push(t);
    else if (t.deadline || t.recurrence) out.upcoming.push(t);
    else out.someday.push(t);
  }
  out.inbox.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  out.today.sort(byDeadline);
  out.upcoming.sort(byDeadline);
  out.someday.sort((a, b) => b.importance - a.importance);
  out.done.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  return out;
}
