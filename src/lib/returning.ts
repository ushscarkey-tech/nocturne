/**
 * Whether this browser already rides Nocturne: signed in, or set up locally.
 * Read straight from storage (no data load), so the landing page can send a
 * returning traveller on to the app before painting itself.
 */
export function isReturning(): boolean {
  try {
    const ls = window.localStorage;
    if (ls.getItem("nocturne:mode") === "cloud") return true;
    const raw = ls.getItem("nocturne:v1:demo");
    if (!raw) return false;
    const data = JSON.parse(raw) as { profile?: { onboardedAt?: string | null } };
    return !!data?.profile?.onboardedAt;
  } catch {
    return false;
  }
}
