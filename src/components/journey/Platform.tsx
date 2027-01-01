"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { routeOf, sessionsOn } from "@/core/sessions";
import { clock, formatCountdown } from "@/core/time";
import type { FocusLevel, Journey, NocturneData } from "@/core/types";
import { useI18n } from "@/i18n";
import { Flap } from "@/components/rail/Flap";
import { SignalHead } from "@/components/rail/Signal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { depart, extendStop, reassessFocus, resumeService } from "@/state/actions";
import { ConfirmFinish } from "./ConfirmFinish";
import { SoundControl } from "./SoundControl";
import { useGlass } from "./useRide";

function lastClosed(data: NocturneData, journey: Journey) {
  return sessionsOn(data.sessions, journey.date)
    .filter((s) => s.status === "done" || s.status === "partial")
    .sort((a, b) => (a.actualEnd ?? "").localeCompare(b.actualEnd ?? ""))
    .pop();
}

const nextStation = (data: NocturneData, journey: Journey) => routeOf(data.sessions, journey.date).find((s) => s.status === "planned");

/** Standing at a platform: its name is in the window, what to do lies on the table. */
export function Halt({ journey, children, late = false }: { journey: Journey; children: ReactNode; late?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="pointer-events-auto absolute right-3 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] z-10 flex gap-2">
        <SoundControl carriage={journey.selectedCarriage} />
        <Link href="/tonight" aria-label={t("common.back")} className="grid size-11 place-items-center rounded-full border border-rule bg-black/35 text-paper transition-colors hover:border-lamp">
          <Icon name="close" size={18} />
        </Link>
      </div>
      <section
        className="lacquer pointer-events-auto absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] mx-auto w-[calc(100%-1.5rem)] max-w-[32rem] animate-[draw-up_800ms_var(--ease-glide)_both] rounded-[6px] px-6 pb-6 pt-5 lg:bottom-6"
        style={late ? { animationDelay: "2700ms" } : undefined}
      >
        {children}
      </section>
    </div>
  );
}

/** ARRIVED: what was just done, stamped; then how long until the doors close. */
export function StationStop({ data, journey, now, arriving = false }: { data: NocturneData; journey: Journey; now: Date; arriving?: boolean }) {
  const { t, fmt } = useI18n();
  const route = routeOf(data.sessions, journey.date);
  const closed = lastClosed(data, journey);
  const task = closed ? data.tasks.find((x) => x.id === closed.taskId) : undefined;
  const next = nextStation(data, journey);
  const nextTask = next ? data.tasks.find((x) => x.id === next.taskId) : undefined;
  const left = journey.stopEndsAt ? (new Date(journey.stopEndsAt).getTime() - now.getTime()) / 1000 : 0;
  const overdue = left <= 0;

  const big = overdue ? t("rail.glass.wait") : t("rail.break");
  const here = fmt.station(closed?.stationName ?? route[0]?.stationName ?? "NOCTURNE");
  useEffect(() => useGlass.setState({ big, small: here, dim: 0 }), [big, here]);

  return (
    <Halt
      journey={journey}
      late={arriving}
    >
      {task && closed && (
        <div className="flex items-center justify-between gap-4">
          <p className="min-w-0 truncate text-[1.125rem]">{task.title}</p>
          <span className="shrink-0 animate-[lit_700ms_var(--ease-glide)_both] text-[0.9375rem] text-lamp" style={{ animationDelay: arriving ? "3500ms" : "400ms" }}>
            {task.status === "archived" ? t("scene.removed") : closed.status === "partial" ? t("scene.continuesLater") : t("scene.done")}
          </span>
        </div>
      )}
      {task && (
        <div className="mt-3 empty:hidden">
          <ConfirmFinish tasks={[task]} compact />
        </div>
      )}
      <div className="my-4 h-px bg-rule-soft" aria-hidden />
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-[0.9375rem] text-mist">{t("rail.next", { name: nextTask?.title ?? "" })}</p>
          <p className="mt-1 text-[2.5rem] leading-none" role="timer" aria-live="off">
            <Flap text={overdue ? clock(now) : formatCountdown(left)} />
          </p>
        </div>
        <SignalHead value={journey.focus} onChange={(v) => reassessFocus(v)} label={t("rail.condition")} size="sm" />
      </div>
      <div className="mt-4 flex gap-3">
        <Button variant="primary" size="lg" className="flex-1" onClick={() => depart()}>
          {t("rail.depart")}
        </Button>
        <Button variant="secondary" size="lg" className="!px-5" onClick={() => extendStop(5)}>
          +{fmt.duration(5)}
        </Button>
      </div>
    </Halt>
  );
}

/** Between study times: the train waits at the platform for the next departure. */
export function ServicePaused({ data, journey, now }: { data: NocturneData; journey: Journey; now: Date }) {
  const { t } = useI18n();
  const next = nextStation(data, journey);
  const nextTask = next ? data.tasks.find((x) => x.id === next.taskId) : undefined;
  const [focus, setFocus] = useState<FocusLevel>(journey.focus);
  const departure = next ? new Date(next.plannedStart) : null;
  const left = departure ? (departure.getTime() - now.getTime()) / 1000 : 0;
  const closed = lastClosed(data, journey);

  const big = departure ? clock(departure) : t("rail.glass.wait");
  useEffect(() => useGlass.setState({ big, small: nextTask?.title ?? "", dim: 0 }), [big, nextTask?.title]);

  return (
    <Halt
      journey={journey}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-[0.9375rem] text-mist">{t("rail.next", { name: nextTask?.title ?? "" })}</p>
          <p className="mt-1 text-[2.5rem] leading-none">
            <Flap text={left > 0 ? formatCountdown(left) : clock(now)} />
          </p>
        </div>
        <SignalHead value={focus} onChange={setFocus} label={t("rail.condition")} size="sm" />
      </div>
      <Button variant="primary" size="lg" className="mt-4 w-full" onClick={() => resumeService(focus)} disabled={!next}>
        {closed ? t("rail.goOn") : t("rail.depart")}
      </Button>
    </Halt>
  );
}
