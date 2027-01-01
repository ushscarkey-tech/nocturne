"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { readIssued, writeIssued } from "@/components/tonight/issued";
import { Machine, type Issuing } from "@/components/tonight/Machine";
import { Platform, type PlatformHandle } from "@/components/tonight/Platform";
import { RecentChangeDetail } from "@/components/tonight/RecentChange";
import { TonightTicket } from "@/components/tonight/TonightTicket";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { pane } from "@/components/window/engine";
import { platformWeather } from "@/components/window/scene";
import { TrainWindow } from "@/components/window/TrainWindow";
import { useI18n } from "@/i18n";
import { boardingTicketFace } from "@/core/stats";
import { useNow } from "@/lib/hooks";
import { lineColor } from "@/lib/lines";
import { taskHref, ticketHref } from "@/lib/paths";
import { routeItems, routeSummary } from "@/lib/route-view";
import { useConflict } from "@/lib/use-planner";
import { board, continueService, setCarriage } from "@/state/actions";
import { enterSample } from "@/state/session";
import { useData } from "@/state/store";

type Panel = null | "route" | "conflict" | "overdue" | "confirm" | "arrival";

/**
 * Before the first departure of the night, the platform: the train standing
 * at it, when it leaves and where it goes, and the machine that issues the
 * ticket. Tear the ticket and you are on your way to the seat. After that,
 * the seat itself, by the window.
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
  const [leaving, setLeaving] = useState(false);
  const aboard = !!journey?.startedAt;
  // Having walked in from the platform, there is nothing on the table: the train is about to go.
  const [walked, setWalked] = useState(false);
  const platform = useRef<PlatformHandle>(null);
  const me = data.profile.id;
  const [kept] = useState(() => readIssued(me, today));
  const [issuing, setIssuing] = useState<Issuing>(kept ? "out" : "choose");
  const [focus, setFocus] = useState<FocusLevel>(kept?.focus ?? journey?.focus ?? "steady");
  // The seat is made ready behind the platform while you stand there with the ticket.
  const [ready, setReady] = useState(!!kept);
  useEffect(() => {
    if (issuing !== "out" || ready) return;
    const id = setTimeout(() => setReady(true), 500);
    return () => clearTimeout(id);
  }, [issuing, ready]);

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

  const carriage = aboard ? journey.selectedCarriage : data.profile.preferredCarriage;
  const weather = platformWeather(carriage);

  function go() {
    board(focus, carriage);
    router.push("/journey");
  }

  /** The stub is off. */
  function depart() {
    setLeaving(true);
    if (riding || ended) {
      setTimeout(() => router.push(ended && ticket ? ticketHref(journey!.id) : "/journey"), 600);
      return;
    }
    void sfx.unlock();
    if (soundAllowed()) void ambience.enable(CARRIAGE_AMBIENCE[carriage]);
    if (aboard) {
      setTimeout(() => sfx.play("doorLock", { volume: 0.8 }), 400);
      setTimeout(go, 1100);
      return;
    }
    setWalked(true);
    setReady(true);
    writeIssued(null);
    setTimeout(() => platform.current?.board(go), 160);
  }

  function issue() {
    void sfx.unlock();
    // Out on the platform: the station's own quiet.
    if (soundAllowed()) void ambience.enable(carriage === "rain" ? "platform-rain" : "platform");
    writeIssued({ by: me, date: today, focus });
    setIssuing("printing");
  }

  const slips: { id: Panel; text: string; loud?: boolean }[] = [
    ...(conflict ? [{ id: "conflict" as const, text: t("rail.slip.conflict"), loud: true }] : []),
    ...(overdue.length ? [{ id: "overdue" as const, text: t("rail.slip.overdue", { n: overdue.length }), loud: true }] : []),
    ...(waiting.length ? [{ id: "confirm" as const, text: t("rail.slip.confirm", { n: waiting.length }) }] : []),
  ];
  const hasTicket = route.length > 0 && (riding || ended || !!summary.next);
  const shown = upcoming.length && !ended ? upcoming : route;

  const slipRow = slips.length > 0 && !leaving && (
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
  );
  const face = boardingTicketFace(data, today, carriage);
  const paper = hasTicket && (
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
      train={aboard ? undefined : face.routeCode}
      seat={aboard ? undefined : t("rail.seat", { car: face.car, seat: face.seat })}
      deal={aboard || !!kept}
    />
  );
  const blank = (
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
  );
  const foot = "absolute inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] mx-auto w-[min(calc(100%-2rem),32rem)] transition-opacity duration-500 lg:bottom-9";
  const away = leaving ? { opacity: 0, transitionDelay: "450ms" } : undefined;
  const dated = (place: string) => (
    <Link href="/service" aria-label={`${fmt.longDate(today)}, ${t("tonight.serviceTime")}`} className={`${dark} ${place} flex min-h-11 items-center text-base text-paper hover:text-lamp`}>
      {fmt.longDate(today)}
    </Link>
  );
  const rows = upcoming.slice(0, 5);

  return (
    <>
      {(aboard || ready) && (
        <TrainWindow key="seat" className="absolute inset-0" words={{ big: leaving || !aboard ? "" : big, small }} weather={weather} label={aboard ? [big, small].filter(Boolean).join(", ") : undefined}>
          {aboard && !walked && (
            <>
              <h1 className="sr-only">{t("shell.tonight")}</h1>
              {dated("absolute left-5 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] lg:bottom-12 lg:left-[9%] lg:top-auto xl:left-[13%]")}
              {!riding && !ended && !!summary.next && (
                <div className={`${dark} absolute right-2.5 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] lg:bottom-12 lg:right-[9%] lg:top-auto xl:right-[13%]`}>
                  <SignalHead value={focus} onChange={setFocus} label={t("rail.condition")} />
                </div>
              )}
              <section aria-label={t("scene.ticketSlot")} className={foot} style={away}>
                {slipRow}
                {paper || blank}
              </section>
            </>
          )}
        </TrainWindow>
      )}

      {!aboard && (
        <Platform ref={platform} near={issuing !== "choose" && hasTicket}>
          <h1 className="sr-only">{t("shell.tonight")}</h1>
          <div className={`${dark} absolute left-5 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] right-5 sm:left-8 lg:bottom-9 lg:left-[6%] lg:right-auto lg:top-auto lg:w-[24rem]`}>
            {dated("w-fit")}
            <p className={`figure mt-1 ${departsAt ? "text-[clamp(3.25rem,17vw,5.5rem)]" : "text-[clamp(2.5rem,11vw,4rem)]"} font-light leading-none tracking-[-0.03em] text-paper [text-shadow:0_2px_30px_rgb(0_0_0/0.7)] [word-break:keep-all] [@media(max-height:620px)]:text-[2.75rem]`}>{departsAt ? clock(departsAt) : big}</p>
            {hasTicket && (
              <button type="button" onClick={() => setPanel("route")} className="group mt-2 block w-full max-w-[24rem] text-left">
                <span className="flex min-h-9 flex-wrap items-center gap-x-3 text-[1.0625rem] text-paper group-hover:text-lamp">
                  <span>{fmt.station(shown[0].stationName)} → {fmt.station(shown[shown.length - 1].stationName)}</span>
                  <span className="text-paper-dim">{t("rail.stops", { n: upcoming.length })}</span>
                  <span className="text-paper-dim">{t("rail.arrivesAt", { at: clock(shown[shown.length - 1].plannedEnd) })}</span>
                </span>
                <span className="mt-2 block max-w-[24rem] border-t border-rule [@media(max-height:740px)]:hidden">
                  {rows.map((s, i) => {
                    const task = data.tasks.find((x) => x.id === s.taskId);
                    return (
                      <span key={s.id} className={`flex items-center gap-3 border-b border-rule-soft py-2.5 text-base leading-none text-paper ${i > 2 ? "max-lg:hidden" : ""}`}>
                        <span className="figure w-12 shrink-0 text-paper-dim">{clock(s.plannedStart)}</span>
                        <span className="h-4 w-[3px] shrink-0" style={{ background: lineColor(data.lines, task?.lineId ?? null) ?? "#8d8272" }} aria-hidden />
                        <span className="min-w-0 truncate leading-tight">{task?.title}</span>
                      </span>
                    );
                  })}
                </span>
              </button>
            )}
          </div>
          <section aria-label={t("scene.ticketSlot")} className={`${foot} lg:left-auto lg:right-[6%] lg:mx-0`} style={away}>
            {slipRow}
            {hasTicket && !riding ? (
              <Machine
                stage={issuing}
                focus={focus}
                onFocus={setFocus}
                carriage={carriage}
                onCarriage={setCarriage}
                onIssue={issue}
                onOut={() => setIssuing("out")}
                onAgain={
                  leaving
                    ? undefined
                    : () => {
                        writeIssued(null);
                        setIssuing("choose");
                      }
                }
                ticket={paper}
              />
            ) : (
              blank
            )}
          </section>
        </Platform>
      )}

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
