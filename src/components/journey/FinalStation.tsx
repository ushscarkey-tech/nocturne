"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ambience } from "@/audio/useAmbience";
import { sfx } from "@/audio/sfx";
import { serviceLeft } from "@/core/journey";
import { routeOf } from "@/core/sessions";
import { summarizeJourney, ticketFace, ticketRowCount } from "@/core/stats";
import { clock } from "@/core/time";
import type { Journey, NocturneData } from "@/core/types";
import { useI18n } from "@/i18n";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { Ticket } from "@/components/ticket/Ticket";
import { haptic } from "@/lib/haptics";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { ticketHref } from "@/lib/paths";
import { continueService, issueTicket } from "@/state/actions";
import { ConfirmFinish } from "./ConfirmFinish";
import { Halt } from "./Platform";
import { useGlass } from "./useRide";

/**
 * The end of the line. The train has stopped, the cabin has gone quiet, and
 * only the fluorescent hum is left. A short summary, then the ticket.
 */
export function FinalStation({ data, journey, now, arriving = false }: { data: NocturneData; journey: Journey; now: Date; arriving?: boolean }) {
  const { t, fmt } = useI18n();
  const [nothingDue, setNothingDue] = useState(false);
  const [details, setDetails] = useState(false);
  const [printing, setPrinting] = useState(false);
  const left = serviceLeft(data, now);
  const s = summarizeJourney(data, journey);
  const route = routeOf(data.sessions, journey.date);
  const last = route[route.length - 1];
  const ticket = data.tickets.find((x) => x.journeyId === journey.id);
  const unfinished = data.tasks.filter((x) => s.taskIds.includes(x.id) && x.status === "active" && !x.recurrence && x.remainingMinutes > 0);
  const focusPath = journey.focusLog.map((f) => t(`common.${f.level}` as const));
  const tonightTasks = data.tasks.filter((x) => s.taskIds.includes(x.id));
  const here = fmt.station(last?.stationName ?? "MIDNIGHT");
  useEffect(() => useGlass.setState({ big: t("rail.glass.done"), small: here, dim: 0 }), [t, here]);

  return (
    <>
      {!printing && (
        <Halt
          journey={journey}
          late={arriving}
        >
          <dl className="grid grid-cols-3 text-center">
            <Figure label={t("journey.focusedTimeLabel")} value={fmt.duration(s.focusedMinutes)} />
            <Figure label={t("journey.stationsLabel")} value={`${s.stationsCompleted}/${s.stationsTotal}`} />
            <Figure label={t("scene.arrived")} value={s.arrival ? clock(s.arrival) : "--:--"} />
          </dl>
          <div className="mt-3 empty:hidden">
            <ConfirmFinish tasks={tonightTasks} compact />
          </div>
          <div className="my-4 h-px bg-rule-soft" aria-hidden />
          {ticket ? (
            <ButtonLink href={ticketHref(journey.id)} variant="primary" size="lg" className="w-full">
              {t("scene.viewTicket")}
            </ButtonLink>
          ) : (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => {
                void sfx.unlock();
                issueTicket(journey.id);
                setPrinting(true);
              }}
            >
              {t("rail.ticketOut")}
            </Button>
          )}
          <div className="mt-2 flex items-center justify-between gap-3">
            <Button variant="ghost" size="sm" className="!px-1" onClick={() => setDetails(true)}>
              {unfinished.length > 0 ? `${t("rail.leftOver")} ${unfinished.length}` : t("scene.details")}
            </Button>
            {left >= 20 && !ticket && (
              <Button variant="ghost" size="sm" className="!px-1" disabled={nothingDue} onClick={() => setNothingDue(!continueService())}>
                {nothingDue ? t("journey.nothingDueNow") : t("rail.goOn")}
              </Button>
            )}
          </div>
        </Halt>
      )}

      <Sheet open={details} onClose={() => setDetails(false)} title={t("journey.tonightJourney")} note={t("scene.finalStation")}>
        <ul className="space-y-3">
          <li className="flex justify-between">
            <span className="text-mist">{t("journey.routeChangesLabel")}</span>
            <span className="tabular text-paper-dim">{journey.routeChanges}</span>
          </li>
          <li className="flex justify-between gap-6">
            <span className="text-mist">{t("journey.timingLabel")}</span>
            <span className="text-right tabular text-paper-dim">
              {unfinished.length > 0 && s.delayMinutes <= 2
                ? t("journey.endedEarly")
                : Math.abs(s.delayMinutes) < 3
                  ? t("journey.onTime")
                  : s.delayMinutes > 0
                    ? t("journey.laterThanPlanned", { duration: fmt.duration(s.delayMinutes) })
                    : t("journey.ahead", { duration: fmt.duration(-s.delayMinutes) })}
            </span>
          </li>
          {focusPath.length > 0 && (
            <li className="flex justify-between gap-6">
              <span className="text-mist">{t("journey.signalLabel")}</span>
              <span className="text-right text-paper-dim">{focusPath.join(" → ")}</span>
            </li>
          )}
        </ul>
        {unfinished.length > 0 && (
          <div className="mt-8">
            <p className="eyebrow">{t("journey.continuesAnotherDay")}</p>
            <ul className="mt-3 space-y-2">
              {unfinished.map((task) => (
                <li key={task.id} className="flex justify-between gap-4">
                  <span className="truncate text-paper-dim">{task.title}</span>
                  <span className="shrink-0 tabular text-sm text-mist">{t("journey.durationLeft", { duration: fmt.duration(task.remainingMinutes) })}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Sheet>

      {printing && <JourneyTicketPrinter data={data} journey={journey} onClose={() => setPrinting(false)} />}
    </>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-rule-soft px-1 [&+&]:border-l">
      <dt className="text-[0.875rem] text-mist">{label}</dt>
      <dd className="figure mt-1 truncate text-[1.625rem] leading-tight">{value}</dd>
    </div>
  );
}

type PrintStage = "opening" | "printing" | "printed" | "keeping";

/**
 * The night's record prints line by line — departure, stations, focus,
 * carriage — and slides out of the slot. You keep it yourself.
 */
function JourneyTicketPrinter({ data, journey, onClose }: { data: NocturneData; journey: Journey; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const [stage, setStage] = useState<PrintStage>("opening");
  const [printed, setPrinted] = useState(0);
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<{ y: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const face = ticketFace(data, journey);
  const rows = ticketRowCount(face);
  // The timeline runs once, whatever the data does meanwhile.
  const rowsAtStart = useRef(rows);

  useEffect(() => {
    const rows = rowsAtStart.current;
    const list = timers.current;
    const at = (ms: number, fn: () => void) => list.push(setTimeout(fn, ms));
    if (reduced) {
      at(200, () => {
        setPrinted(rows);
        setStage("printed");
      });
    } else {
      at(700, () => {
        setStage("printing");
        sfx.play("printLong");
      });
      for (let i = 1; i <= rows; i++) at(700 + i * 300, () => setPrinted(i));
      at(700 + rows * 300 + 450, () => {
        setStage("printed");
        haptic("settle");
        ambience.duck(0.4, 3);
      });
      // The arrival stamp comes down on the fresh ticket (see the `stamp` keyframes).
      at(700 + rows * 300 + 450 + 420, () => {
        sfx.play("stamp", { volume: 0.9 });
        haptic("press");
      });
    }
    return () => list.forEach(clearTimeout);
  }, [reduced]);

  function keep() {
    if (stage !== "printed") return;
    haptic("press");
    sfx.play("paper");
    setStage("keeping");
    timers.current.push(setTimeout(() => router.push(ticketHref(journey.id, true)), reduced ? 200 : 1100));
  }

  const out = stage === "printed" || stage === "keeping";
  const ratio = rows ? printed / rows : 0;
  const pointer = {
    onPointerDown: (e: React.PointerEvent) => {
      if (stage !== "printed") return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      dragStart.current = { y: e.clientY, moved: false };
      setDragging(true);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!dragStart.current) return;
      const dy = e.clientY - dragStart.current.y;
      if (Math.abs(dy) > 4) dragStart.current.moved = true;
      setDrag(Math.max(-30, Math.min(180, dy)));
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!dragStart.current) return;
      const dy = e.clientY - dragStart.current.y;
      const tapped = !dragStart.current.moved;
      dragStart.current = null;
      setDragging(false);
      if (tapped || dy > 56) keep();
      else setDrag(0);
    },
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center bg-black/55 px-6 pt-[calc(var(--strip)+max(1rem,env(safe-area-inset-top)))] animate-fade" role="dialog" aria-label={t("scene.journeyRecord")}>
      <div className="flex w-full max-w-md justify-end">
        <button type="button" onClick={onClose} className={`grid size-11 place-items-center rounded-full border border-rule bg-black/35 text-paper transition-colors hover:border-lamp ${stage === "printing" || stage === "opening" ? "invisible" : ""}`} aria-label={t("shell.close")}>
          <Icon name="close" size={18} />
        </button>
      </div>
      {/* A slot in the panel, and nothing else. */}
      <div className="z-10 mt-4 w-full max-w-[22rem] animate-[hang_700ms_var(--ease-glide)_both]">
        <p className="mb-5 text-center text-base text-paper-dim">{stage === "printed" || stage === "keeping" ? " " : t("scene.printing")}</p>
        <div className="h-[7px] rounded-full bg-black shadow-[inset_0_0_0_1px_rgb(216_185_136/0.45),0_0_30px_rgb(255_206_136/0.12)]" />
      </div>

      <div className="relative w-full max-w-[21rem] flex-1 overflow-hidden">
        <div
          className="mx-auto w-fit touch-none select-none will-change-transform"
          style={{
            transform:
              stage === "keeping"
                ? "translateY(60vh) scale(0.3) rotate(4deg)"
                : `translateY(calc(${-100 + (out ? 96 : ratio * 90)}% + ${drag}px))`,
            opacity: stage === "keeping" ? 0 : 1,
            transition: dragging
              ? "none"
              : stage === "keeping"
                ? "transform 1000ms cubic-bezier(0.5, 0, 0.2, 1), opacity 700ms 300ms"
                : stage === "printing"
                  ? "transform 300ms steps(3, end)"
                  : "transform 600ms var(--ease-glide)",
          }}
          role={stage === "printed" ? "button" : undefined}
          tabIndex={stage === "printed" ? 0 : -1}
          aria-label={stage === "printed" ? t("scene.keepTicket") : undefined}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && keep()}
          {...pointer}
        >
          <div className={stage === "printing" ? "motion-safe-only animate-jitter" : ""}>
            <Ticket face={face} style={journey.selectedCarriage} size="lg" printed={out ? undefined : printed} stamp={out} stampFresh />
          </div>
        </div>
      </div>

      <div className={`w-full max-w-md pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-opacity duration-150 ${stage === "printed" ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <Button variant="primary" size="lg" className="w-full" onClick={keep} tabIndex={stage === "printed" ? 0 : -1}>
          {t("rail.take")}
        </Button>
      </div>
    </div>
  );
}
