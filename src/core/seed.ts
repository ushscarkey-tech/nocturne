/**
 * Realistic demo data relative to "now", so the experience is visible
 * immediately: a student with a few deadlines this week, a Biology Midterm
 * line, weekday evening Service Time and a week of past journeys.
 */
import { stopsOf } from "./availability";
import { newId } from "./ids";
import { planToday } from "./planner";
import { boardingDetails, stationName } from "./stations";
import { addDays, atMinutes, parseHM, serviceDate } from "./time";
import { PROFILE_DEFAULTS, type Locale } from "./types";
import { SEED_TEXT } from "./seed-text";
import type {
  CarriageId,
  Journey,
  Level,
  Line,
  NocturneData,
  Profile,
  StudySession,
  StudyWindow,
  Task,
  Ticket,
} from "./types";
import { CARRIAGE_AMBIENCE } from "./journey";

type TaskSeed = Partial<Task> & { title: string; key: string };

export function defaultWindows(userId: string): StudyWindow[] {
  const out: StudyWindow[] = [];
  const add = (day: number, start: string, end: string) =>
    out.push({
      id: newId(),
      userId,
      dayOfWeek: day,
      specificDate: null,
      startTime: start,
      endTime: end,
      recurring: true,
      enabled: true,
      kind: "available",
    });
  for (const day of [1, 2, 3, 4, 5]) {
    add(day, "17:00", "18:30");
    add(day, "19:40", "23:30");
  }
  for (const day of [0, 6]) {
    add(day, "14:00", "17:00");
    add(day, "19:40", "22:30");
  }
  return out;
}

export function createSeedData(now: Date, profileBase?: Partial<Profile>, locale: Locale = "en"): NocturneData {
  const L = SEED_TEXT[locale];
  const today = serviceDate(now);
  const userId = profileBase?.id ?? newId();
  const stamp = (daysAgo: number) => atMinutes(addDays(today, -daysAgo), 12 * 60).toISOString();

  const profile: Profile = {
    id: userId,
    name: "Traveller",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    createdAt: stamp(10),
    preferredCarriage: "rain",
    autoTunnel: true,
    ...PROFILE_DEFAULTS,
    onboardedAt: stamp(10),
    ...(profileBase as Partial<Profile>),
  } as Profile;

  const lines: Line[] = [
    {
      id: newId(),
      userId,
      title: L.bioLine,
      description: L.bioLineDesc,
      targetDate: addDays(today, 17),
      createdAt: stamp(9),
    },
    {
      id: newId(),
      userId,
      title: L.researchLine,
      description: L.researchLineDesc,
      targetDate: addDays(today, 20),
      createdAt: stamp(8),
    },
  ];
  const [bio, research] = lines;

  const task = (seed: TaskSeed): Task & { key: string } => ({
    id: newId(),
    userId,
    description: "",
    deadline: null,
    estimatedMinutes: 60,
    remainingMinutes: seed.estimatedMinutes ?? 60,
    interest: 3 as Level,
    difficulty: 3 as Level,
    importance: 3 as Level,
    splittable: true,
    minSessionMinutes: 25,
    maxSessionMinutes: 60,
    recurrence: null,
    userEstimatedMinutes: null,
    status: "active",
    lineId: null,
    createdAt: stamp(7),
    updatedAt: stamp(1),
    completedAt: null,
    ...seed,
  });

  const seeds = [
    task({ key: "math", title: L.math, description: L.mathDesc, deadline: addDays(today, 2), estimatedMinutes: 180, remainingMinutes: 150, interest: 2, difficulty: 4, importance: 5 }),
    task({ key: "physics", title: L.physics, description: L.physicsDesc, deadline: addDays(today, 4), estimatedMinutes: 180, remainingMinutes: 110, interest: 2, difficulty: 4, importance: 4 }),
    task({ key: "bio", title: L.bio, description: L.bioDesc, deadline: addDays(today, 5), estimatedMinutes: 240, remainingMinutes: 240, interest: 3, difficulty: 2, importance: 4, lineId: bio.id, maxSessionMinutes: 45 }),
    task({ key: "report", title: L.report, description: L.reportDesc, deadline: addDays(today, 6), estimatedMinutes: 150, remainingMinutes: 150, interest: 4, difficulty: 3, importance: 3, lineId: research.id }),
    task({ key: "vocab", title: L.vocab, description: L.vocabDesc, estimatedMinutes: 30, remainingMinutes: 30, interest: 3, difficulty: 1, importance: 3, recurrence: { freq: "daily" }, maxSessionMinutes: 30, minSessionMinutes: 15 }),
    task({ key: "photo", title: L.photo, deadline: addDays(today, 10), estimatedMinutes: 120, remainingMinutes: 120, interest: 4, difficulty: 3, importance: 4, lineId: bio.id }),
    task({ key: "resp", title: L.resp, deadline: addDays(today, 14), estimatedMinutes: 120, remainingMinutes: 120, interest: 3, difficulty: 4, importance: 4, lineId: bio.id }),
    task({ key: "slides", title: L.slides, deadline: addDays(today, 18), estimatedMinutes: 180, remainingMinutes: 180, interest: 4, difficulty: 2, importance: 3, lineId: research.id }),
    task({ key: "popeco", title: L.popeco, deadline: addDays(today, -2), estimatedMinutes: 100, remainingMinutes: 0, interest: 3, difficulty: 3, importance: 4, lineId: bio.id, status: "done", completedAt: stamp(3) }),
    task({ key: "community", title: L.community, deadline: addDays(today, -1), estimatedMinutes: 90, remainingMinutes: 0, interest: 4, difficulty: 2, importance: 4, lineId: bio.id, status: "done", completedAt: stamp(1) }),
    task({ key: "chem", title: L.chem, deadline: addDays(today, -3), estimatedMinutes: 80, remainingMinutes: 0, interest: 3, difficulty: 2, importance: 3, status: "done", completedAt: stamp(4) }),
    task({ key: "book", title: L.book, description: L.bookDesc, estimatedMinutes: 240, remainingMinutes: 240, interest: 5, difficulty: 2, importance: 2 }),
    task({ key: "essay", title: L.essay, status: "inbox", estimatedMinutes: 0, remainingMinutes: 0, createdAt: stamp(0) }),
  ];
  const byKey = Object.fromEntries(seeds.map((t) => [t.key, t.id]));
  const tasks: Task[] = seeds.map((seed) => {
    const t: Task & { key?: string } = { ...seed };
    delete t.key;
    return t;
  });

  const windows = defaultWindows(userId);
  // A one-off extra window this weekend, to show exceptions.
  windows.push({
    id: newId(),
    userId,
    dayOfWeek: null,
    specificDate: addDays(today, ((6 - now.getDay() + 7) % 7) || 7),
    startTime: "10:00",
    endTime: "12:00",
    recurring: false,
    enabled: true,
    kind: "available",
  });

  // ---- Past week of journeys -------------------------------------------------
  type Stop = [key: string, planned: number, actual: number, status?: "done" | "partial"];
  const history: { daysAgo: number; carriage: CarriageId; stops: Stop[]; changes: number; focus: ("low" | "steady" | "sharp")[] }[] = [
    { daysAgo: 6, carriage: "quiet", stops: [["chem", 50, 55], ["vocab", 30, 30], ["popeco", 50, 48]], changes: 0, focus: ["steady"] },
    { daysAgo: 5, carriage: "rain", stops: [["popeco", 50, 52], ["vocab", 30, 25], ["chem", 30, 34], ["math", 30, 30]], changes: 1, focus: ["sharp", "steady"] },
    { daysAgo: 4, carriage: "rain", stops: [["community", 45, 45], ["vocab", 30, 30], ["physics", 35, 40]], changes: 0, focus: ["steady"] },
    { daysAgo: 2, carriage: "tunnel", stops: [["physics", 30, 15, "partial"], ["vocab", 30, 28], ["community", 45, 50]], changes: 2, focus: ["steady", "low"] },
    { daysAgo: 1, carriage: "moon", stops: [["vocab", 30, 30], ["physics", 20, 20]], changes: 0, focus: ["sharp"] },
  ];

  const sessions: StudySession[] = [];
  const journeys: Journey[] = [];
  const tickets: Ticket[] = [];
  for (const day of history) {
    const date = addDays(today, -day.daysAgo);
    let cursor = parseHM("19:40") + (day.daysAgo === 2 ? 25 : 0);
    const plannedStartMin = parseHM("19:40");
    let plannedCursor = plannedStartMin;
    const daySessions: StudySession[] = day.stops.map(([key, planned, actual, status], i) => {
      const start = cursor;
      cursor += actual + (actual >= 45 ? 10 : 5);
      plannedCursor += planned + (planned >= 45 ? 10 : 5);
      return {
        id: newId(),
        taskId: byKey[key],
        userId,
        date,
        sequence: i,
        stationName: stationName(date, i, day.stops.length),
        plannedStart: atMinutes(date, start).toISOString(),
        plannedEnd: atMinutes(date, start + actual).toISOString(),
        plannedMinutes: planned,
        workMinutes: planned,
        completedMinutes: actual,
        creditedMinutes: status === "partial" ? actual : planned,
        status: status ?? "done",
        locked: false,
        actualStart: atMinutes(date, start).toISOString(),
        actualEnd: atMinutes(date, start + actual).toISOString(),
        elapsedSeconds: actual * 60,
        resumedAt: null,
        focusBefore: day.focus[0],
        focusAfter: day.focus[day.focus.length - 1],
        endedBy: status === "partial" ? "low-focus" : "complete",
        extendedMinutes: Math.max(0, actual - planned),
      };
    });
    sessions.push(...daySessions);
    const focused = daySessions.reduce((a, s) => a + s.completedMinutes, 0);
    const first = daySessions[0];
    const last = daySessions[daySessions.length - 1];
    const journey: Journey = {
      id: newId(),
      userId,
      date,
      phase: "final",
      ...boardingDetails(date),
      plannedMinutes: daySessions.reduce((a, s) => a + s.workMinutes, 0),
      focusedMinutes: focused,
      stationsPlanned: daySessions.length,
      stationsCompleted: daySessions.filter((s) => s.status === "done").length,
      routeChanges: day.changes,
      selectedCarriage: day.carriage,
      selectedAmbience: CARRIAGE_AMBIENCE[day.carriage],
      plannedDeparture: atMinutes(date, plannedStartMin).toISOString(),
      plannedArrival: atMinutes(date, plannedCursor - 5).toISOString(),
      startedAt: first.actualStart,
      completedAt: last.actualEnd,
      stopEndsAt: null,
      focus: day.focus[day.focus.length - 1],
      focusLog: day.focus.map((level, i) => ({ at: atMinutes(date, plannedStartMin + i * 60).toISOString(), level })),
      changeLog: [],
    };
    journeys.push(journey);
    for (const s of daySessions) {
      const t = tasks.find((x) => x.id === s.taskId);
      // A finished task was finished when its last station ended.
      if (t?.status === "done") t.completedAt = s.actualEnd;
    }
    tickets.push({
      id: newId(),
      journeyId: journey.id,
      userId,
      generatedAt: last.actualEnd!,
      ticketStyle: day.carriage,
      serial: date.slice(5).replace("-", ""),
    });
  }

  const base: NocturneData = { profile, tasks, windows, sessions, lines, journeys, tickets };
  // Tonight's route, built by the real planner.
  const planned = planToday(
    { tasks, windows, sessions, userId, stops: stopsOf(profile) },
    { now, focus: "steady", mode: "reoptimize", reason: "initial" },
  );
  return { ...base, sessions: planned.sessions };
}

/** A fresh, empty account with default Service Time. */
export function createEmptyData(profile: Profile): NocturneData {
  return {
    profile,
    tasks: [],
    windows: defaultWindows(profile.id),
    sessions: [],
    lines: [],
    journeys: [],
    tickets: [],
  };
}
