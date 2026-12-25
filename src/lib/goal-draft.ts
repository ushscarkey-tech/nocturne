/** What someone typed into the planner on the front page, kept for when they start. */
export interface StoredGoalDraft {
  title: string;
  /** YYYY-MM-DD */
  targetDate: string;
  scope: string;
}

const KEY = "nocturne:goal-draft";

export function saveGoalDraft(d: StoredGoalDraft) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage unavailable: they type it again */
  }
}

export function readGoalDraft(): StoredGoalDraft | null {
  try {
    const d = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as StoredGoalDraft | null;
    return d && typeof d.title === "string" && typeof d.scope === "string" && typeof d.targetDate === "string" ? d : null;
  } catch {
    return null;
  }
}

export function clearGoalDraft() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}
