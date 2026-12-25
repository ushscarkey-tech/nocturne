"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { availabilityForDate } from "@/core/availability";
import { goalStatus } from "@/core/goal";
import { awaitingConfirmation, journeyFor, serviceLeft as serviceMinutesLeft } from "@/core/journey";
import { remainingSeconds, routeOf } from "@/core/sessions";
import { clock, formatHM, serviceDate, serviceMinutes } from "@/core/time";
import { Button, ButtonLink, buttonClass } from "@/components/ui/Button";
import { useQuickAdd } from "@/components/quickadd/QuickAdd";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { ConfirmFinish } from "@/components/journey/ConfirmFinish";
import { DaysLeft } from "@/components/lines/GoalTrack";
import { RouteLine } from "@/components/route/RouteLine";
import { FlipText } from "@/components/scene/FlipText";
import { PlatformScene } from "@/components/scene/PlatformScene";
import { ConflictNotice } from "@/components/tonight/ConflictNotice";
import { DepartureBoard, RecentChangeDetail } from "@/components/tonight/DepartureBoard";
import { ArrivalLine, ArrivalSheet, useArrivals } from "@/components/tonight/ArrivalForecast";
import { useGlossary } from "@/components/help/Glossary";
import { Coach } from "@/components/tonight/Coach";
import { useNow } from "@/lib/hooks";
import { lineColor } from "@/lib/lines";
import { lineHref, taskHref, ticketHref } from "@/lib/paths";
import { routeItems, routeSummary } from "@/lib/route-view";
import { useConflict } from "@/lib/use-planner";
import { continueService, loadSampleData } from "@/state/actions";
import { useI18n } from "@/i18n";
import { useData } from "@/state/store";

type Panel = null | "route" | "conflict" | "overdue" | "confirm" | "arrival";

/**
 * Tonight is one scene: an empty platform at night, the time the train
 * leaves, and the way on board. Everything else is a tap away.
 */
export default function TonightPage() {
  const data = useData();
  const { t, fmt } = useI18n();
  const now = useNow(1000);
  const today = serviceDate(now);
  const journey = journeyFor(data, today);
  const summary = routeSummary(data, today);
  const route = routeOf(data.sessions, today);
  const windows = availabilityForDate(data.windows, today);
  const { conflict, forecast } = useConflict(data, now);
  const arrivals = useArrivals(data, forecast, today);
  const [panel, setPanel] = useState<Panel>(null);
  const [nothingDue, setNothingDue] = useState(false);
  const router = useRouter();
  const boardRef = useRef<HTMLDivElement>(null);
  const departRef = useRef<HTMLDivElement>(null);
  const boardButtonRef = useRef<HTMLDivElement>(null);
  const ticket = journey ? data.tickets.find((x) => x.journeyId === journey.id) : undefined;
  const tasksById = new Map(data.tasks.map((task) => [task.id, task]));

  const riding = !!journey && ["cabin", "stop", "paused"].includes(journey.phase) && !!journey.startedAt;
  const ended = journey?.phase === "final" && !!journey.startedAt;
  const nowMin = serviceMinutes(now, today);
  const serviceLeft = windows.some((w) => w.end > nowMin);
  const minutesLeft = ended ? serviceMinutesLeft(data, now) : 0;
  const active = summary.active;
  const next = active ?? summary.next;
  const nextTask = next ? tasksById.get(next.taskId) : undefined;
  const departsAt = summary.next ? new Date(summary.next.plannedStart) : null;
  const departsNow = !!departsAt && departsAt.getTime() <= now.getTime() + 60_000;
  const isEmptyAccount = !data.tasks.some((task) => task.status !== "archived");
  const hasAnyService = data.windows.some((w) => w.enabled && w.kind === "available");
  const overdue = data.tasks.filter(
    (task) => task.status === "active" && !task.recurrence && task.deadline && task.deadline < today && task.remainingMinutes > 0,
  );
  const waiting = data.tasks.filter(awaitingConfirmation);
  // The nearest goal still being worked on.
  const goal = data.lines
    .map((line) => ({ line, status: goalStatus(line, data.tasks, arrivals, today) }))
    .filter((g) => g.status.daysLeft !== null && g.status.daysLeft >= 0 && g.status.state !== "done" && g.status.state !== "empty")
    .sort((a, b) => a.status.daysLeft! - b.status.daysLeft!)[0];

  return (
    <div className="relative isolate flex h-full flex-col">
      {/* An empty platform at night. */}
      <PlatformScene className="absolute inset-0 -z-10" fade={false} stationName={fmt.station(next?.stationName ?? "NOCTURNE")} />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,14,12,0.72)_0%,rgba(6,14,12,0.05)_22%,rgba(6,14,12,0)_40%,rgba(6,14,12,0.78)_70%,rgba(6,14,12,0.96)_100%)] lg:bg-[linear-gradient(180deg,rgba(6,14,12,0.6)_0%,rgba(6,14,12,0)_24%,rgba(6,14,12,0)_52%,rgba(6,14,12,0.85)_100%)]" />
      {/* Wide screens: the rail and the departure side read against a soft darkness from the left. */}
      <div className="pointer-events-none absolute inset-0 -z-10 hidden bg-[linear-gradient(90deg,rgba(6,14,12,0.8)_0%,rgba(6,14,12,0.35)_38%,rgba(6,14,12,0)_62%)] lg:block" />

      <header className="flex animate-enter items-start justify-between gap-4 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] md:px-10 md:pt-8 lg:pl-[18rem] lg:pt-9" style={{ animationDelay: "100ms" }}>
        <div>
          <h1 className="text-lg font-bold">{fmt.longDate(today)}</h1>
          {windows.length > 0 && (
            <Link href="/service" className="mt-0.5 inline-block text-[0.9375rem] tabular text-paper-dim hover:text-paper" aria-label={t("tonight.serviceLabel")}>
              {t("tonight.serviceTime")}{" "}
              {windows
                .filter((w) => w.end > nowMin || !serviceLeft)
                .map((w) => `${formatHM(w.start)}–${formatHM(w.end)}`)
                .join(", ")}
            </Link>
          )}
        </div>
        <Link href="/settings" aria-label={t("shell.settings")} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-paper-dim hover:text-paper lg:hidden">
          <Icon name="settings" size={22} />
        </Link>
      </header>

      {/* The departure board hanging over the platform. */}
      {route.length > 0 && (
        <div ref={boardRef} className="mt-6 w-full px-5 md:max-w-2xl md:px-10 lg:absolute lg:right-12 lg:top-32 lg:mt-0 lg:w-[31rem] lg:max-w-none lg:px-0 xl:right-16 xl:w-[36rem]">
          <DepartureBoard data={data} now={now} forecast={forecast} onOpen={() => setPanel("route")} className="animate-enter" style={{ animationDelay: "550ms" }} />
        </div>
      )}

      {/* The platform breathes here. */}
      <div className="min-h-0 flex-1" />

      <section aria-label={t("tonight.next")} className="w-full px-5 pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:max-w-2xl md:px-10 lg:max-w-[50rem] lg:pb-16 lg:pl-[18rem] lg:pr-0">
        {riding && active && nextTask ? (
          <div className="animate-enter" style={{ animationDelay: "280ms" }}>
            <p className="text-[0.9375rem] font-semibold text-lamp">
              {t("scene.onBoardNow")} · {fmt.station(active.stationName)}
            </p>
            <p className="mt-3 line-clamp-2 break-words font-display text-[1.875rem] leading-tight">{nextTask.title}</p>
            <p className="mt-2 tabular text-[0.9375rem] text-mist">
              {t("tonight.left", { min: remainingSeconds(active, now) / 60 })}
              {summary.arrival && <> · {t("tonight.finalArrival", { at: clock(summary.arrival) })}</>}
            </p>
          </div>
        ) : riding ? (
          <>
            <p className="text-[0.9375rem] font-semibold text-lamp">{t("scene.onBoardNow")}</p>
            <p className="mt-3 font-display text-[1.875rem] leading-tight">{t("scene.waiting")}</p>
          </>
        ) : ended ? (
          <>
            <p className="text-[0.9375rem] font-semibold text-lamp">{t("scene.finalStation")}</p>
            <p className="mt-3 font-display text-[1.875rem] leading-tight">{t("tonight.complete")}</p>
            {!ticket && minutesLeft >= 20 &&
              (nothingDue ? (
                <p className="mt-3 text-[0.9375rem] text-mist">{t("journey.nothingDueNow")}</p>
              ) : (
                <button
                  type="button"
                  onClick={() => (continueService() ? router.push("/journey") : setNothingDue(true))}
                  className="mt-3 min-h-9 text-left text-[0.9375rem] text-mist underline decoration-rule underline-offset-4 hover:text-paper"
                >
                  {t("journey.serviceTimeLeft", { duration: fmt.duration(minutesLeft) })}
                </button>
              ))}
          </>
        ) : summary.next && nextTask ? (
          <div ref={departRef}>
            <p className="eyebrow animate-enter" style={{ animationDelay: "280ms" }}>{t("scene.departure")}</p>
            <p className="mt-1 animate-enter tabular text-[clamp(4rem,20vw,6rem)] font-extrabold leading-none tracking-[-0.03em] text-paper lg:text-[7.5rem]" style={{ animationDelay: "360ms" }}>
              <FlipText text={departsNow ? t("tonight.now") : clock(departsAt!)} />
            </p>
            <p className="mt-3 animate-enter tabular text-base font-medium text-paper-dim" style={{ animationDelay: "460ms" }}>
              {t("scene.stopsSummary", { n: summary.remaining, min: fmt.duration(summary.plannedMinutes) })}
              {summary.arrival && (
                <>
                  {", "}
                  {t("tonight.arrive", { at: clock(summary.arrival) })}
                </>
              )}
            </p>
            <ArrivalLine summary={arrivals} onOpen={() => setPanel("arrival")} className="mt-3 animate-enter" style={{ animationDelay: "520ms" }} />
          </div>
        ) : (
          <EmptyState
            isEmptyAccount={isEmptyAccount}
            hasAnyService={hasAnyService}
            hasWindows={windows.length > 0}
            serviceLeft={serviceLeft}
          />
        )}

        {!isEmptyAccount && (riding || ended || !summary.next) && (
          <ArrivalLine summary={arrivals} onOpen={() => setPanel("arrival")} className="mt-3 animate-enter" style={{ animationDelay: "520ms" }} />
        )}

        {goal && (
          <Link href={lineHref(goal.line.id)} className="mt-3 flex max-w-md animate-enter items-center gap-2.5 text-[0.9375rem] text-paper-dim hover:text-paper" style={{ animationDelay: "560ms" }}>
            <span className="h-1.5 w-5 shrink-0 rounded-full" style={{ background: lineColor(data.lines, goal.line.id)! }} aria-hidden />
            <span className="truncate">{goal.line.title}</span>
            <DaysLeft status={goal.status} className="shrink-0 font-bold text-paper" />
          </Link>
        )}

        {(conflict || overdue.length > 0 || waiting.length > 0) && (
          <div className="mt-5 flex animate-enter flex-wrap gap-2" style={{ animationDelay: "580ms" }}>
            {conflict && (
              <Chip tone="signal" onClick={() => setPanel("conflict")}>
                {t("conflict.rescueChip")}
              </Chip>
            )}
            {overdue.length > 0 && <Chip onClick={() => setPanel("overdue")}>{t("scene.pastDeadline", { n: overdue.length })}</Chip>}
            {waiting.length > 0 && <Chip onClick={() => setPanel("confirm")}>{t("scene.checkTasks", { n: waiting.length })}</Chip>}
          </div>
        )}

        <div ref={boardButtonRef} className="mt-5 animate-enter" style={{ animationDelay: "700ms" }}>
          {riding ? (
            <ButtonLink href="/journey" variant="primary" size="lg" className="w-full">
              {t("scene.returnToTrain")}
            </ButtonLink>
          ) : ended ? (
            <ButtonLink href={ticket ? ticketHref(journey!.id) : "/journey"} variant="primary" size="lg" className="w-full">
              {ticket ? t("tonight.viewTicket") : t("scene.collectTicket")}
            </ButtonLink>
          ) : summary.next ? (
            <ButtonLink href="/journey" variant="primary" size="lg" className="w-full ">
              {t("scene.board")}
            </ButtonLink>
          ) : null}
        </div>
      </section>

      {!riding && !ended && summary.next && nextTask && (
        <Coach
          steps={[
            { target: boardRef, title: t("scene.coach1Title"), body: t("scene.coach1") },
            { target: departRef, title: t("scene.coach2Title"), body: t("scene.coach2") },
            { target: boardButtonRef, title: t("scene.coach3Title"), body: t("scene.coach3") },
          ]}
        />
      )}

      <Sheet open={panel === "route"} onClose={() => setPanel(null)} title={t("scene.routeSheet")} note={fmt.longDate(today)}>
        <RecentChangeDetail data={data} now={now} forecast={forecast} />
        <RouteLine items={routeItems(data, today)} compact />
        <div className="mt-6 flex justify-between gap-3">
          <span className="flex gap-1">
            <ButtonLink href="/service" variant="ghost" size="sm">
              {t("tonight.serviceTime")}
            </ButtonLink>
            <Button variant="ghost" size="sm" onClick={() => useGlossary.getState().show("route")}>
              {t("scene.seeTerms")}
            </Button>
          </span>
          <ButtonLink href="/route" variant="secondary" size="sm">
            {t("scene.editRoute")}
          </ButtonLink>
        </div>
      </Sheet>
      <ArrivalSheet open={panel === "arrival"} onClose={() => setPanel(null)} summary={arrivals} today={today} onResolve={() => setPanel("conflict")} />
      <Sheet open={panel === "conflict"} onClose={() => setPanel(null)} title={t("conflict.rescueChip")}>
        {conflict ? <ConflictNotice conflict={conflict} /> : <p className="text-[0.9375rem] leading-relaxed text-mist">{t("conflict.everythingFits")}</p>}
      </Sheet>
      <Sheet open={panel === "overdue"} onClose={() => setPanel(null)} title={t("tonight.pastDeadline")}>
        <ul className="space-y-3 text-[0.9375rem]">
          {overdue.map((task) => (
            <li key={task.id}>
              <Link href={taskHref(task.id, "deadline")} className="text-paper underline decoration-rule underline-offset-4">
                {task.title}
              </Link>
              <p className="mt-0.5 text-mist">{t("tonight.wasDue", { date: fmt.shortDate(task.deadline!), min: task.remainingMinutes })}</p>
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
    </div>
  );
}

function Chip({ children, onClick, tone = "lamp" }: { children: ReactNode; onClick: () => void; tone?: "lamp" | "signal" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-[0.9375rem] font-medium transition-colors ${
        tone === "signal" ? "bg-signal text-night-950 hover:bg-[#ffa392]" : "bg-night-700 text-paper hover:bg-rule"
      }`}
    >
      {children}
    </button>
  );
}

function EmptyState({
  isEmptyAccount,
  hasAnyService,
  hasWindows,
  serviceLeft,
}: {
  isEmptyAccount: boolean;
  hasAnyService: boolean;
  hasWindows: boolean;
  serviceLeft: boolean;
}) {
  const { t } = useI18n();
  const link = "text-paper underline decoration-rule underline-offset-4";
  return (
    <div className="max-w-md">
      <div className="text-lg leading-relaxed text-paper">
        {isEmptyAccount ? (
          <>
            <p>{t("tonight.emptyLine")}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <ButtonLink href="/lines?new=1" variant="primary" size="lg">
                {t("lines.newLine")}
              </ButtonLink>
              <button type="button" onClick={() => useQuickAdd.getState().show()} className={buttonClass("secondary", "lg")}>
                {t("tonight.addTask")}
              </button>
              <button
                type="button"
                onClick={() => void loadSampleData()}
                className="min-h-11 w-full text-left text-[0.9375rem] text-paper-dim underline decoration-rule underline-offset-4 hover:text-paper"
              >
                {t("tonight.sample")}
              </button>
            </div>
          </>
        ) : !hasAnyService ? (
          <>
            <p>{t("tonight.needService")}</p>
            <div className="mt-5">
              <ButtonLink href="/service" variant="primary">
                {t("tonight.setService")}
              </ButtonLink>
            </div>
          </>
        ) : !hasWindows ? (
          <p>
            {t("tonight.noServiceSpread")}{" "}
            <Link href="/service" className={link}>
              {t("tonight.addTimeToday")}
            </Link>
          </p>
        ) : !serviceLeft ? (
          <p>
            {t("tonight.serviceEnded")}{" "}
            <Link href="/service" className={link}>
              {t("tonight.adjustService")}
            </Link>
          </p>
        ) : (
          <p>
            {t("tonight.nothingDue")}{" "}
            <Link href="/route" className={link}>
              {t("tonight.pullForward")}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
