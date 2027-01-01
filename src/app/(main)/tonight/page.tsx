"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { sfx, soundAllowed } from "@/audio/sfx";
import { ambience } from "@/audio/useAmbience";
import { availabilityForDate } from "@/core/availability";
import { goalStatus } from "@/core/goal";
import { awaitingConfirmation, CARRIAGE_AMBIENCE, journeyFor, serviceLeft as serviceMinutesLeft } from "@/core/journey";
import { remainingSeconds, routeOf } from "@/core/sessions";
import { clock, serviceDate, serviceMinutes } from "@/core/time";
import type { FocusLevel } from "@/core/types";
import { ConfirmFinish } from "@/components/journey/ConfirmFinish";
import { useQuickAdd } from "@/components/quickadd/QuickAdd";
import { SignalHead } from "@/components/rail/Signal";
import { RouteLine } from "@/components/route/RouteLine";
import { ArrivalLine, ArrivalSheet, useArrivals } from "@/components/tonight/ArrivalForecast";
import { ConflictNotice } from "@/components/tonight/ConflictNotice";
import { RecentChangeDetail } from "@/components/tonight/RecentChange";
import { TonightTicket } from "@/components/tonight/TonightTicket";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { pane } from "@/components/window/engine";
import { platformWeather } from "@/components/window/scene";
import { TrainWindow } from "@/components/window/TrainWindow";
import { useI18n } from "@/i18n";
import { useNow } from "@/lib/hooks";
import { taskHref, ticketHref } from "@/lib/paths";
import { routeItems, routeSummary } from "@/lib/route-view";
import { useConflict } from "@/lib/use-planner";
import { board, continueService } from "@/state/actions";
import { enterSample } from "@/state/session";
import { useData } from "@/state/store";

type Panel = null | "route" | "conflict" | "overdue" | "confirm" | "arrival";

/**
 * A seat by the window of a train that hasn't left. The glass shows when it
 * will; the ticket on the table is the way to go.
 */
export default function TonightPage() {
  const data = useData();
  const { t, fmt } = useI18n();
  const now = useNow(1000);
  const router = useRouter();
  const today = serviceDate(now);
  const journey = journeyFor(data, today);
  const summary = routeSummary(data, today);
  const route = routeOf(data.sessions, today);
  const windows = availabilityForDate(data.windows, today);
  const { conflict, forecast } = useConflict(data, now);
  const arrivals = useArrivals(data, forecast, today);
  const [panel, setPanel] = useState<Panel>(null);
  const [focus, setFocus] = useState<FocusLevel>(journey?.focus ?? "steady");
  const [leaving, setLeaving] = useState(false);

  const ticket = journey ? data.tickets.find((x) => x.journeyId === journey.id) : undefined;
  const riding = !!journey && ["cabin", "stop", "paused"].includes(journey.phase) && !!journey.startedAt;
  const ended = journey?.phase === "final" && !!journey.startedAt;
  const serviceLeft = windows.some((w) => w.end > serviceMinutes(now, today));
  const canGoOn = ended && !ticket && serviceMinutesLeft(data, now) >= 20;
  const active = summary.active;
  const upcoming = route.filter((s) => s.status === "planned" || s.status === "active");
  const departsAt = summary.next ? new Date(summary.next.plannedStart) : null;
  const departsNow = !!departsAt && departsAt.getTime() <= now.getTime() + 60_000;
  const noTasks = !data.tasks.some((task) => task.status !== "archived");
  const noHours = !data.windows.some((w) => w.enabled && w.kind === "available");
  const overdue = data.tasks.filter((x) => x.status === "active" && !x.recurrence && x.deadline && x.deadline < today && x.remainingMinutes > 0);
  const waiting = data.tasks.filter(awaitingConfirmation);
  const goal = data.lines
    .map((line) => ({ line, status: goalStatus(line, data.tasks, arrivals, today) }))
    .filter((g) => g.status.daysLeft !== null && g.status.daysLeft >= 0 && g.status.state !== "done" && g.status.state !== "empty")
    .sort((a, b) => a.status.daysLeft! - b.status.daysLeft!)[0];

  // What the glass shows.
  const minutesLeft = active ? Math.ceil(remainingSeconds(active, now) / 60) : 0;
  const big = riding
    ? active
      ? t("rail.more", { min: minutesLeft })
      : t("rail.glass.wait")
    : ended
      ? t("rail.glass.done")
      : departsAt
        ? departsNow
          ? t("rail.glass.now")
          : clock(departsAt)
        : noTasks
          ? t("rail.glass.empty")
          : noHours
            ? t("rail.glass.hours")
            : windows.length === 0
              ? t("rail.glass.off")
              : t("rail.glass.free");
  const small = goal ? (goal.status.daysLeft === 0 ? t("rail.glass.dday0", { goal: goal.line.title }) : t("rail.glass.dday", { n: goal.status.daysLeft!, goal: goal.line.title })) : "";

  useEffect(() => {
    // Coming back to a ride under way it is already at speed; having just torn the ticket, it pulls out from standing.
    if (riding && active?.resumedAt) pane.run(!leaving);
    else pane.stand();
  }, [riding, active?.resumedAt, leaving]);

  // The signs go out before the train moves; the seat and the window stay as they are.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-leaving", leaving);
    return () => document.documentElement.removeAttribute("data-leaving");
  }, [leaving]);
  const dark = `transition-opacity duration-700 ${leaving ? "pointer-events-none opacity-0" : ""}`;

  const carriage = journey?.startedAt ? journey.selectedCarriage : data.profile.preferredCarriage;
  const weather = platformWeather(carriage);

  /** Punch, tear, and the same window starts to move. */
  function depart() {
    setLeaving(true);
    if (!riding && !ended) {
      void sfx.unlock();
      if (soundAllowed()) void ambience.enable(CARRIAGE_AMBIENCE[carriage]);
      setTimeout(() => sfx.play("doorLock", { volume: 0.8 }), 500);
      setTimeout(() => {
        board(focus, carriage);
        router.push("/journey");
      }, 1450);
    } else {
      setTimeout(() => router.push(ended && ticket ? ticketHref(journey!.id) : "/journey"), 750);
    }
  }

  const slips: { id: Panel; text: string; loud?: boolean }[] = [
    ...(conflict ? [{ id: "conflict" as const, text: t("rail.slip.conflict"), loud: true }] : []),
    ...(overdue.length ? [{ id: "overdue" as const, text: t("rail.slip.overdue", { n: overdue.length }), loud: true }] : []),
    ...(waiting.length ? [{ id: "confirm" as const, text: t("rail.slip.confirm", { n: waiting.length }) }] : []),
  ];
  const hasTicket = route.length > 0 && (riding || ended || !!summary.next);
  const shown = upcoming.length && !ended ? upcoming : route;

  return (
    <>
      <TrainWindow className="absolute inset-0" words={{ big: leaving ? "" : big, small }} weather={weather} label={[big, small].filter(Boolean).join(", ")}>
        <h1 className="sr-only">{t("shell.tonight")}</h1>

        <Link
          href="/service"
          aria-label={`${fmt.longDate(today)}, ${t("tonight.serviceTime")}`}
          className={`${dark} absolute left-5 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] flex min-h-11 items-center text-base text-paper hover:text-lamp lg:bottom-12 lg:left-[9%] lg:top-auto xl:left-[13%]`}
        >
          {fmt.longDate(today)}
        </Link>

        {!riding && !ended && !!summary.next && (
          <div className={`${dark} absolute right-2.5 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] lg:bottom-12 lg:right-[9%] lg:top-auto xl:right-[13%]`}>
            <SignalHead value={focus} onChange={setFocus} label={t("rail.condition")} />
          </div>
        )}

        <section
          aria-label={t("scene.ticketSlot")}
          className="absolute inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] mx-auto w-[min(calc(100%-2rem),32rem)] transition-opacity duration-500 lg:bottom-9"
          style={leaving ? { opacity: 0, transitionDelay: "850ms" } : undefined}
        >
          {slips.length > 0 && !leaving && (
            <div className="mb-2 flex justify-center gap-2">
              {slips.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPanel(s.id)}
                  className="flex min-h-11 animate-[deal_520ms_var(--ease-glide)_both] items-center gap-2 px-3 text-[0.9375rem] text-paper hover:text-lamp"
                  style={{ animationDelay: `${420 + i * 90}ms` }}
                >
                  <span className={`size-1.5 rounded-full ${s.loud ? "bg-signal" : "bg-lamp"}`} aria-hidden />
                  {s.text}
                </button>
              ))}
            </div>
          )}
          {hasTicket ? (
            <TonightTicket
              from={fmt.station(shown[0].stationName)}
              to={fmt.station(shown[shown.length - 1].stationName)}
              departs={clock(shown[0].plannedStart)}
              arrives={clock(shown[shown.length - 1].plannedEnd)}
              stations={shown}
              tasks={data.tasks}
              lines={data.lines}
              action={riding ? t("rail.toSeat") : ended ? t("rail.ticketOut") : t("rail.depart")}
              onOpen={() => setPanel("route")}
              onDepart={depart}
            />
          ) : (
            <Blank>
              {noTasks ? (
                <>
                  <ButtonLink href="/lines?new=1" variant="primary" size="lg">
                    {t("rail.newGoal")}
                  </ButtonLink>
                  <Button variant="secondary" size="lg" onClick={() => useQuickAdd.getState().show()}>
                    {t("rail.addTask")}
                  </Button>
                  <button type="button" onClick={() => void enterSample()} className="min-h-11 w-full text-paper-dim hover:text-lamp">
                    {t("tonight.sample")}
                  </button>
                </>
              ) : noHours || windows.length === 0 || !serviceLeft ? (
                <ButtonLink href="/service" variant="primary" size="lg">
                  {t("rail.setHours")}
                </ButtonLink>
              ) : (
                <ButtonLink href="/route" variant="primary" size="lg">
                  {t("tonight.pullForward")}
                </ButtonLink>
              )}
            </Blank>
          )}
        </section>
      </TrainWindow>

      <Sheet open={panel === "route"} onClose={() => setPanel(null)} title={t("scene.routeSheet")} note={fmt.longDate(today)}>
        <RecentChangeDetail data={data} now={now} forecast={forecast} />
        <RouteLine items={routeItems(data, today)} compact />
        <ArrivalLine summary={arrivals} onOpen={() => setPanel("arrival")} className="mt-4" />
        {canGoOn && (
          <Button variant="secondary" className="mt-4 w-full" onClick={() => continueService() && router.push("/journey")}>
            {t("journey.serviceTimeLeft", { duration: fmt.duration(serviceMinutesLeft(data, now)) })}
          </Button>
        )}
        <div className="mt-6 flex justify-between gap-3">
          <ButtonLink href="/service" variant="ghost" size="sm">
            {t("tonight.serviceTime")}
          </ButtonLink>
          <ButtonLink href="/route" variant="secondary" size="sm">
            {t("scene.editRoute")}
          </ButtonLink>
        </div>
      </Sheet>
      <ArrivalSheet open={panel === "arrival"} onClose={() => setPanel(null)} summary={arrivals} today={today} onResolve={() => setPanel("conflict")} />
      <Sheet open={panel === "conflict"} onClose={() => setPanel(null)} title={t("conflict.rescueChip")}>
        {conflict ? <ConflictNotice conflict={conflict} /> : <p className="text-[1.0625rem] text-mist">{t("conflict.everythingFits")}</p>}
      </Sheet>
      <Sheet open={panel === "overdue"} onClose={() => setPanel(null)} title={t("tonight.pastDeadline")}>
        <ul className="divide-y divide-rule-soft">
          {overdue.map((task) => (
            <li key={task.id}>
              <Link href={taskHref(task.id, "deadline")} className="flex items-baseline justify-between gap-4 py-3.5">
                <span className="min-w-0 truncate text-[1.0625rem]">{task.title}</span>
                <span className="figure shrink-0 text-signal">{fmt.shortDate(task.deadline!)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
      <Sheet open={panel === "confirm"} onClose={() => setPanel(null)} title={t("journey.plannedTimeUsedUp")}>
        <ConfirmFinish tasks={data.tasks} compact />
        {waiting.length === 0 && (
          <div className="flex justify-end">
            <Button variant="ghost" onClick={() => setPanel(null)}>
              {t("conflict.done")}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}

/** No ticket yet: what would get one. */
function Blank({ children }: { children: ReactNode }) {
  return <div className="flex animate-[deal_520ms_var(--ease-glide)_260ms_both] flex-wrap items-center justify-center gap-x-4 gap-y-2 pb-2">{children}</div>;
}
