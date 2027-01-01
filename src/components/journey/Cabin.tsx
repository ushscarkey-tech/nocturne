"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { elapsedSeconds, remainingSeconds, routeOf } from "@/core/sessions";
import { clock, formatCountdown } from "@/core/time";
import type { Journey, NocturneData, StudySession } from "@/core/types";
import { useI18n } from "@/i18n";
import { CabKey } from "@/components/rail/Cab";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { lineColor } from "@/lib/lines";
import { useDocumentTitle, useWakeLock } from "@/lib/wake-lock";
import { addTaskTime, endJourney, finishEarly, lowFocus, needMoreTime, pause, resume } from "@/state/actions";
import { SoundControl } from "./SoundControl";
import { useGlass } from "./useRide";

const REVEAL_MS = 7000;
const TUNNEL_AFTER_MS = 75_000;

/**
 * Riding: the time left and the task on the glass, and under it the way
 * travelled and the four keys. In the tunnel only the glass stays.
 */
export function Cabin({
  data,
  journey,
  active,
  now,
  tunnel,
  onTunnel,
}: {
  data: NocturneData;
  journey: Journey;
  active: StudySession;
  now: Date;
  tunnel: boolean;
  onTunnel: (on: boolean) => void;
}) {
  const { t, fmt } = useI18n();
  const [sheet, setSheet] = useState<null | "early" | "more" | "end">(null);
  const quietSince = useRef(0);

  const task = data.tasks.find((x) => x.id === active.taskId);
  // This station is the last of the task: finishing it means the task is done.
  const lastPart = !!task && !task.recurrence && active.workMinutes >= task.remainingMinutes - 1;
  const route = routeOf(data.sessions, journey.date);
  const index = route.findIndex((s) => s.id === active.id);
  const next = route.slice(index + 1).find((s) => s.status === "planned");
  const nextTask = next ? data.tasks.find((x) => x.id === next.taskId) : undefined;
  const remaining = remainingSeconds(active, now);
  const paused = !active.resumedAt;
  const fraction = Math.min(1, elapsedSeconds(active, now) / Math.max(1, active.plannedMinutes * 60));
  const color = lineColor(data.lines, task?.lineId ?? null) ?? "#d8b988";

  useWakeLock(!paused);
  useDocumentTitle(`${paused ? "❚❚ " : ""}${formatCountdown(remaining)} ${task?.title ?? ""}`);

  const big = formatCountdown(remaining);
  useEffect(() => useGlass.setState({ big, small: task?.title ?? "", dim: tunnel ? 0.72 : 0 }), [big, task?.title, tunnel]);

  const wake = useCallback(() => {
    quietSince.current = Date.now();
    if (tunnel) onTunnel(false);
  }, [tunnel, onTunnel]);

  useEffect(() => {
    quietSince.current = Date.now();
  }, [active.id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input,textarea,button,a,dialog");
      wake();
      if (e.key === " " && !typing) {
        e.preventDefault();
        if (paused) resume();
        else pause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wake, paused]);

  // Into the tunnel after a quiet stretch; out again as the station comes up.
  useEffect(() => {
    if (!data.profile.autoTunnel || paused || sheet) return;
    const quiet = Date.now() - quietSince.current;
    if (!tunnel && quiet > TUNNEL_AFTER_MS + REVEAL_MS && remaining > 8 * 60) onTunnel(true);
    if (tunnel && remaining < 120) onTunnel(false);
  }, [now, data.profile.autoTunnel, paused, sheet, tunnel, remaining, onTunnel]);

  return (
    <div
      className="pointer-events-none absolute inset-0"
      onPointerDownCapture={wake}
    >
      <h1 className="sr-only">{task?.title}</h1>
      {tunnel && <button type="button" className="pointer-events-auto absolute inset-0 cursor-default" aria-label={t("journey.soundSettings")} onClick={wake} />}

      <div className={`pointer-events-auto animate-[fade_1400ms_ease-out_500ms_backwards] transition-opacity duration-1000 ${tunnel ? "!pointer-events-none opacity-0" : ""}`}>
        <div className="absolute left-3 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))]">
          <WallButton icon="moon" label={t("rail.key.tunnel")} onClick={() => onTunnel(true)} />
        </div>
        <div className="absolute right-3 top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] flex gap-2">
          <SoundControl carriage={journey.selectedCarriage} />
          <Link href="/tonight" aria-label={t("common.back")} className="grid size-11 place-items-center rounded-full border border-rule bg-black/35 text-paper transition-colors hover:border-lamp">
            <Icon name="close" size={18} />
          </Link>
        </div>
      </div>

      <section
        aria-label={t("scene.controls")}
        className={`pointer-events-auto absolute inset-x-0 bottom-0 mx-auto w-full max-w-[34rem] px-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-1000 lg:bottom-3 lg:max-w-[38rem] ${tunnel ? "!pointer-events-none translate-y-6 opacity-0" : ""}`}
      >
        <div className="animate-[draw-up_1400ms_var(--ease-glide)_400ms_both] px-3.5 pb-2">
          <p className="sr-only" role="timer" aria-live="off">
            {t("journey.countdownRemaining", { countdown: formatCountdown(remaining) })}
          </p>
          {/* the way, and the light of the train on it */}
          <div className="relative h-px" role="progressbar" aria-label={t("journey.routeProgress")} aria-valuenow={Math.round(fraction * 100)} aria-valuemin={0} aria-valuemax={100}>
            <span className="absolute inset-0 bg-paper/25" aria-hidden />
            <span className="absolute inset-y-0 left-0" style={{ width: `${fraction * 100}%`, background: color }} aria-hidden />
            <span
              className={`absolute top-1/2 h-[3px] w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffe9c2] shadow-[0_0_16px_3px_rgb(255_206_136/0.65)] transition-[left,opacity] duration-1000 ease-linear ${paused ? "opacity-40" : ""}`}
              style={{ left: `calc(14px + ${fraction} * (100% - 28px))` }}
              aria-hidden
            />
          </div>
          <p className="mt-3 flex items-baseline justify-between gap-4 text-[0.9375rem] text-paper-dim">
            <span className="min-w-0 truncate">{next ? t("rail.next", { name: nextTask?.title ?? fmt.station(next.stationName) }) : t("rail.terminus")}</span>
            <span className="shrink-0">{t("rail.arrivesAt", { at: clock(new Date(now.getTime() + remaining * 1000)) })}</span>
          </p>
          <div className="mx-auto mt-5 grid max-w-[27rem] grid-cols-5 gap-1" role="group">
            <CabKey icon="flag" label={t("rail.key.early")} onClick={() => setSheet("early")} />
            <CabKey icon="more" label={t("rail.key.more")} onClick={() => setSheet("more")} />
            {paused ? <CabKey lit icon="play" label={t("rail.key.go")} onClick={() => resume()} /> : <CabKey lit icon="pause" label={t("rail.key.pause")} onClick={() => pause()} />}
            <CabKey icon="tired" label={t("rail.key.tired")} onClick={() => lowFocus()} />
            <CabKey icon="leave" label={t("rail.key.leave")} onClick={() => setSheet("end")} />
          </div>
        </div>
      </section>

      <div className="pointer-events-auto">
        <Sheet open={sheet === "early"} onClose={() => setSheet(null)} title={t("journey.finishedEarly")} note={task?.title}>
          <div className="grid gap-3">
            {lastPart ? (
              <>
                <Button variant="primary" size="lg" onClick={() => { setSheet(null); finishEarly(true); }}>
                  {t("journey.wholeTaskComplete")}
                </Button>
                <Button variant="secondary" size="lg" onClick={() => { setSheet(null); addTaskTime(task.id, 30); finishEarly(false); }}>
                  {t("journey.needs30MinMore")}
                </Button>
              </>
            ) : (
              <>
                <Button variant="primary" size="lg" onClick={() => { setSheet(null); finishEarly(false); }}>
                  {t("journey.thisStationDone")}
                </Button>
                {!task?.recurrence && (
                  <Button variant="secondary" size="lg" onClick={() => { setSheet(null); finishEarly(true); }}>
                    {t("journey.wholeTaskComplete")}
                  </Button>
                )}
              </>
            )}
          </div>
        </Sheet>
        <Sheet open={sheet === "more"} onClose={() => setSheet(null)} title={t("journey.needMoreTime")} note={task?.title}>
          <div className="grid grid-cols-3 gap-3">
            {[5, 10, 15].map((m) => (
              <Button key={m} variant="primary" size="lg" className="!px-3" onClick={() => { setSheet(null); needMoreTime(m); }}>
                +{fmt.duration(m)}
              </Button>
            ))}
          </div>
        </Sheet>
        <Sheet open={sheet === "end"} onClose={() => setSheet(null)} title={t("journey.endTonightJourney")}>
          <div className="grid gap-3">
            <Button variant="danger" size="lg" onClick={() => { setSheet(null); endJourney(); }}>
              {t("journey.endJourney")}
            </Button>
            <Button variant="ghost" onClick={() => setSheet(null)}>
              {t("journey.keepRiding")}
            </Button>
          </div>
        </Sheet>
      </div>
    </div>
  );
}

/** A switch on the wall. */
export function WallButton({ icon, label, onClick, pressed }: { icon: "moon" | "sound"; label: string; onClick: () => void; pressed?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={pressed} className="grid size-11 place-items-center rounded-full border border-rule bg-black/35 text-paper transition-colors hover:border-lamp">
      <Icon name={icon} size={20} />
    </button>
  );
}
