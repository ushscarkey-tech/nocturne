import { routeOf } from "./sessions";
import { boardingDetails, seeded } from "./stations";
import { addDays, clock, diffDays, parseDateKey, serviceDate } from "./time";
import type { CarriageId, DateKey, FocusLevel, Journey, NocturneData, StudySession } from "./types";

const closed = (s: StudySession) => s.status === "done" || s.status === "partial";

export interface JourneySummary {
  journey: Journey;
  stations: StudySession[];
  focusedMinutes: number;
  /** The night's work: what was planned at boarding, or more when work was added on the way. */
  plannedMinutes: number;
  /** How much of it got done. */
  completedWork: number;
  stationsCompleted: number;
  stationsTotal: number;
  departure: string | null;
  arrival: string | null;
  /** Positive = arrived later than planned, negative = ahead of schedule. */
  delayMinutes: number;
  /** completedWork / plannedMinutes, 0..1. Exactly 1 only when all of it is done. */
  completionRate: number;
  taskIds: string[];
}

/** A share that is not quite everything never reads as 100%. */
const shareOf = (part: number, whole: number) => (whole <= 0 ? 0 : part >= whole ? 1 : Math.min(0.99, part / whole));

export function summarizeJourney(data: NocturneData, journey: Journey): JourneySummary {
  const stations = data.sessions
    .filter((s) => s.date === journey.date && s.status !== "skipped")
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart));
  const done = stations.filter(closed);
  const focusedMinutes = done.reduce((sum, s) => sum + s.completedMinutes, 0);
  const departure = done[0]?.actualStart ?? journey.startedAt;
  const lastEnd = done.length ? done[done.length - 1].actualEnd : null;
  const arrival = lastEnd ?? journey.completedAt;
  const rawDelay =
    arrival && journey.plannedArrival
      ? Math.round((new Date(arrival).getTime() - new Date(journey.plannedArrival).getTime()) / 60_000)
      : 0;
  const sumOf = (list: StudySession[], f: (s: StudySession) => number) => list.reduce((a, s) => a + f(s), 0);
  // Work that was on the route and not reached (a station the traveller skipped on purpose is not).
  const left = data.sessions.filter(
    (s) => s.date === journey.date && (s.status === "planned" || s.status === "active" || (s.status === "skipped" && s.endedBy === "unreached")),
  );
  const work = sumOf(done, (s) => (s.status === "done" ? s.workMinutes : s.creditedMinutes));
  // Finishing a whole task covers its later stations too, which then left the route.
  const ahead = sumOf(done, (s) => (s.endedBy === "early-all" ? Math.max(0, s.creditedMinutes - s.workMinutes) : 0));
  const leftWork = sumOf(left, (s) => s.workMinutes);
  const plannedMinutes = Math.max(journey.plannedMinutes, work + leftWork);
  const completedWork = Math.min(work + ahead, plannedMinutes - leftWork);
  const completionRate = shareOf(completedWork, plannedMinutes);
  const finished = completionRate === 1;
  const stationsCompleted = finished ? done.length : done.filter((s) => s.status === "done").length;
  const stationsTotal = finished ? done.length : Math.max(journey.stationsPlanned, done.length + left.length);
  return {
    journey,
    stations,
    focusedMinutes,
    plannedMinutes,
    completedWork,
    stationsCompleted,
    stationsTotal,
    departure,
    arrival,
    // Stopping early is not "ahead of schedule": only a finished route gains time.
    delayMinutes: rawDelay < 0 && !finished ? 0 : rawDelay,
    completionRate,
    taskIds: [...new Set(stations.map((s) => s.taskId))],
  };
}

export interface DayFocus {
  date: DateKey;
  minutes: number;
}

export function focusByDay(sessions: StudySession[], today: DateKey, days = 7): DayFocus[] {
  const out: DayFocus[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const minutes = sessions.filter((s) => s.date === date && closed(s)).reduce((sum, s) => sum + s.completedMinutes, 0);
    out.push({ date, minutes });
  }
  return out;
}

/** Days the long view of the archive looks back over. */
export const ARCHIVE_DAYS = 28;

export interface ArchiveStats {
  /** The last 7 days including today, and the 7 before. */
  weekFocused: number;
  previousWeekFocused: number;
  // Everything below covers the last 28 days.
  stationsCompleted: number;
  /** Share of the planned work that got done, over the nights with a ticket: what their tickets say, together. */
  completionRate: number;
  estimatedMinutes: number;
  actualMinutes: number;
  /** actual / estimated for finished stations. */
  estimateRatio: number;
  averageDelay: number;
  routeChanges: number;
  byHour: { hour: number; minutes: number; completion: number }[];
  focusMix: Record<FocusLevel, number>;
}

export function archiveStats(data: NocturneData, today: DateKey): ArchiveStats {
  const within = (date: DateKey) => diffDays(date, today) >= 0 && diffDays(date, today) < ARCHIVE_DAYS;
  const past = data.sessions.filter((s) => within(s.date));
  const week = past.filter((s) => diffDays(s.date, today) < 7);
  const prevWeek = past.filter((s) => diffDays(s.date, today) >= 7 && diffDays(s.date, today) < 14);
  const sum = (list: StudySession[]) => list.filter(closed).reduce((a, s) => a + s.completedMinutes, 0);

  const finished = past.filter((s) => s.status === "done");
  const estimated = finished.reduce((a, s) => a + s.workMinutes, 0);
  const actual = finished.reduce((a, s) => a + s.completedMinutes, 0);

  const ticketed = new Set(data.tickets.map((t) => t.journeyId));
  const nights = data.journeys.filter((j) => within(j.date) && j.startedAt).map((j) => summarizeJourney(data, j));
  // A night still under way has no completion or delay yet.
  const collected = nights.filter((n) => ticketed.has(n.journey.id));
  const sumOf = (f: (n: JourneySummary) => number) => collected.reduce((a, n) => a + f(n), 0);

  const hours = new Map<number, { minutes: number; done: number; total: number }>();
  for (const s of past.filter((x) => closed(x) && x.actualStart)) {
    const hour = new Date(s.actualStart!).getHours();
    const h = hours.get(hour) ?? { minutes: 0, done: 0, total: 0 };
    h.minutes += s.completedMinutes;
    h.total += 1;
    if (s.status === "done") h.done += 1;
    hours.set(hour, h);
  }

  const focusMix: Record<FocusLevel, number> = { low: 0, steady: 0, sharp: 0 };
  for (const n of collected) for (const f of n.journey.focusLog) focusMix[f.level] += 1;

  return {
    weekFocused: sum(week),
    previousWeekFocused: sum(prevWeek),
    stationsCompleted: nights.reduce((a, n) => a + n.stationsCompleted, 0),
    completionRate: shareOf(sumOf((n) => n.completedWork), sumOf((n) => n.plannedMinutes)),
    estimatedMinutes: estimated,
    actualMinutes: actual,
    estimateRatio: estimated ? actual / estimated : 1,
    averageDelay: collected.length ? Math.round(sumOf((n) => n.delayMinutes) / collected.length) : 0,
    routeChanges: sumOf((n) => n.journey.routeChanges),
    byHour: [...hours.entries()]
      .map(([hour, h]) => ({ hour, minutes: h.minutes, completion: h.total ? h.done / h.total : 0 }))
      .sort((a, b) => a.hour - b.hour),
    focusMix,
  };
}

/** Ticket face values derived from a journey. */
export interface TicketFace {
  /** "boarding": printed before the night starts; "journey": the record after it. */
  kind: "boarding" | "journey";
  serial: string;
  /** Line code: month-day + platform, e.g. "NL-0925-04". */
  routeCode: string;
  /** First and last station names of the night. */
  from: string;
  to: string;
  /** Stable long serial, e.g. "N0925·0417·83". */
  serialLong: string;
  dateLabel: string;
  departure: string;
  arrival: string;
  stops: number;
  focused: number;
  carriage: string;
  seat: string;
  car: string;
  platform: string;
  status: "ROUTE COMPLETE" | "PARTIAL ROUTE" | "SHORT JOURNEY" | "VALID TONIGHT";
  /** Share of planned work completed, 0..100. */
  completion: number;
  /** 0..1 values that drive subtle per-ticket variation. */
  hueShift: number;
  stationMarks: ("done" | "partial" | "open")[];
}

const CARRIAGE_LABEL = { quiet: "QUIET CAR", rain: "RAIN CAR", tunnel: "TUNNEL CAR", moon: "MOON CAR" } as const;
const MONTHS_UPPER = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const pad2 = (n: number) => String(n).padStart(2, "0");

/** Ticket identity shared by the boarding pass and the night's ticket (both derive from the date). */
function ticketIdentity(date: DateKey, platform: string) {
  const d = parseDateKey(date);
  const md = `${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
  const rand = seeded(`ticket:${date}`);
  const block = String(Math.floor(rand() * 10_000)).padStart(4, "0");
  const check = pad2(Math.floor(rand() * 100));
  return {
    serial: md,
    dateLabel: `${MONTHS_UPPER[d.getMonth()]} ${pad2(d.getDate())} ${d.getFullYear()}`,
    routeCode: `NL-${md}-${platform.padStart(2, "0")}`,
    serialLong: `N${md}·${block}·${check}`,
    day: d.getDate(),
  };
}

function endpoints(stations: StudySession[]): { from: string; to: string } {
  const from = stations[0]?.stationName || "NOCTURNE";
  const to = stations[stations.length - 1]?.stationName || "NOCTURNE";
  return { from, to };
}

export function ticketFace(data: NocturneData, journey: Journey): TicketFace {
  const s = summarizeJourney(data, journey);
  const id = ticketIdentity(journey.date, journey.platform);
  const everyStation = s.stationsCompleted >= s.stationsTotal;
  const status: TicketFace["status"] =
    s.completionRate === 1 || (everyStation && s.completionRate >= 0.9) ? "ROUTE COMPLETE" : s.completionRate >= 0.5 ? "PARTIAL ROUTE" : "SHORT JOURNEY";
  return {
    kind: "journey",
    serial: id.serial,
    routeCode: id.routeCode,
    ...endpoints(s.stations),
    serialLong: id.serialLong,
    dateLabel: id.dateLabel,
    departure: s.departure ? clock(s.departure) : "--:--",
    arrival: s.arrival ? clock(s.arrival) : "--:--",
    stops: s.stationsTotal,
    focused: s.focusedMinutes,
    carriage: CARRIAGE_LABEL[journey.selectedCarriage],
    seat: journey.seat,
    car: journey.car,
    platform: journey.platform,
    status,
    completion: Math.round(s.completionRate * 100),
    hueShift: ((s.focusedMinutes * 7 + id.day * 13) % 100) / 100,
    stationMarks: s.stations.map((x) => (x.status === "done" ? "done" : x.status === "partial" ? "partial" : "open")),
  };
}

/**
 * Printable rows of a ticket, in print order. Rows before `split` sit above
 * the perforation. The Ticket component renders exactly these rows.
 */
export type TicketRowId = "header" | "date" | "times" | "route" | "grid1" | "grid2" | "gridSm" | "stub" | "code";

export function ticketRows(size: "sm" | "md" | "lg" = "lg"): { rows: TicketRowId[]; split: number } {
  if (size === "sm") return { rows: ["header", "times", "route", "gridSm", "stub", "code"], split: 4 };
  return { rows: ["header", "date", "times", "route", "grid1", "grid2", "stub", "code"], split: 6 };
}

/** How many rows the printer lays down for a ticket (drives the Ticket `printed` prop). */
export function ticketRowCount(face: TicketFace, size: "sm" | "md" | "lg" = "lg"): number {
  void face;
  return ticketRows(size).rows.length;
}

/** The boarding pass printed before tonight's journey starts: planned figures only. */
export function boardingTicketFace(data: NocturneData, date: DateKey, carriage: CarriageId): TicketFace {
  const route = routeOf(data.sessions, date);
  const details = boardingDetails(date);
  const id = ticketIdentity(date, details.platform);
  const planned = route.reduce((sum, s) => sum + s.workMinutes, 0);
  const last = route[route.length - 1];
  return {
    kind: "boarding",
    serial: id.serial,
    routeCode: id.routeCode,
    ...endpoints(route),
    serialLong: id.serialLong,
    dateLabel: id.dateLabel,
    departure: route[0] ? clock(route[0].plannedStart) : "--:--",
    arrival: last ? clock(last.plannedEnd) : "--:--",
    stops: route.length,
    focused: planned,
    carriage: CARRIAGE_LABEL[carriage],
    seat: details.seat,
    car: details.car,
    platform: details.platform,
    status: "VALID TONIGHT",
    completion: 0,
    hueShift: ((planned * 7 + id.day * 13) % 100) / 100,
    stationMarks: route.map(() => "open"),
  };
}

export function isToday(date: DateKey, now: Date): boolean {
  return date === serviceDate(now);
}
