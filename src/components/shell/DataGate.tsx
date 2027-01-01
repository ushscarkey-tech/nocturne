"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { journeyFor } from "@/core/journey";
import { activeSession, remainingSeconds } from "@/core/sessions";
import { serviceDate } from "@/core/time";
import { downloadText, pickTextFile } from "@/data/backup";
import { introSeen } from "@/lib/intro";
import { checkNotifications, notifyArrival } from "@/lib/notify";
import { arrive, depart, ensureToday } from "@/state/actions";
import { bootstrap, persistStorage, recoverLocal, restoreBackup } from "@/state/session";
import { useStore } from "@/state/store";
import { Button } from "@/components/ui/Button";
import { SampleStrip } from "./SampleStrip";
import { useI18n } from "@/i18n";

/** Loads the traveller's data (or sends them to sign in) before rendering. */
export function DataGate({ children, onboarding = false }: { children: ReactNode; onboarding?: boolean }) {
  const status = useStore((s) => s.status);
  const onboarded = useStore((s) => !!s.data?.profile.onboardedAt);
  const error = useStore((s) => s.error);
  const repo = useStore((s) => s.repo);
  const sample = useStore((s) => s.sample);
  const router = useRouter();
  const { t } = useI18n();

  useEffect(() => {
    if (status !== "idle") return;
    bootstrap().then((r) => {
      if (r === "login") router.replace("/login");
    });
  }, [status, router]);

  // Other tabs' writes are taken in rather than overwritten.
  useEffect(() => {
    if (status !== "ready" || !repo?.watch) return;
    return repo.watch((theirs) => useStore.getState().adopt(theirs));
  }, [status, repo]);

  // Changes that failed while offline go out when the connection returns.
  useEffect(() => {
    const retry = () => useStore.getState().retrySync();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);

  // Once someone has set up, ask the browser to keep their data under storage pressure.
  useEffect(() => {
    if (status === "ready" && onboarded) persistStorage();
  }, [status, onboarded]);

  // Newcomers see the intro deck first, then the welcome guide sets things up.
  const needsWelcome = status === "ready" && !onboarded && !onboarding;
  useEffect(() => {
    if (needsWelcome) router.replace(introSeen() ? "/welcome" : "/intro");
  }, [needsWelcome, router]);

  if (status === "error") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-8 text-center">
        <h1 className="font-display text-[1.75rem]">{t("shell.signalLost")}</h1>
        <p className="max-w-sm text-mist">{error}</p>
        <Button variant="secondary" onClick={() => useStore.getState().reset()}>
          {t("shell.retry")}
        </Button>
      </div>
    );
  }

  if (status === "recovery") return <Recovery />;

  if (status !== "ready" || needsWelcome) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5" role="status" aria-live="polite">
        <span className="sr-only">{t("shell.preparingRoute")}</span>
        <span className="relative block h-px w-40 animate-[fade_600ms_ease-out_400ms_both] overflow-hidden bg-rule-soft" aria-hidden>
          <span className="absolute inset-y-0 w-1/3 animate-[pass-by_1500ms_cubic-bezier(.5,0,.3,1)_infinite] bg-[linear-gradient(90deg,transparent,#fff0d2)]" />
        </span>
      </div>
    );
  }

  return (
    <>
      <JourneyDaemon key={`${repo?.kind} ${sample}`} />
      <SampleStrip />
      {repo?.kind === "memory" && !sample && (
        <p
          role="status"
          className="fixed inset-x-0 top-0 z-50 border-b border-signal/40 bg-night-850/95 px-4 pb-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] text-center text-[0.9375rem] text-signal"
        >
          {t("shell.memoryOnly")}
        </p>
      )}
      {children}
    </>
  );
}

/**
 * Saved data that couldn't be read. Nothing has been written over it: a copy
 * is kept on the device, and the traveller chooses how to go on.
 */
function Recovery() {
  const recovery = useStore((s) => s.recovery);
  const { t } = useI18n();
  const [confirmFresh, setConfirmFresh] = useState(false);
  const [notBackup, setNotBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!recovery) return null;
  const salvaged = recovery.salvaged;
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-8 py-12 text-center">
      <h1 className="max-w-md font-display text-[1.875rem] leading-tight">{t("shell.recover.title")}</h1>
      <p className="max-w-sm text-[0.9375rem] leading-relaxed text-mist">
        {recovery.backupKey ? t("shell.recover.body") : t("shell.recover.bodyNoCopy")}
      </p>
      <div className="flex w-full max-w-xs flex-col gap-3">
        {salvaged && (
          <>
            <Button variant="primary" disabled={busy} onClick={() => run(() => recoverLocal("salvaged"))}>
              {t("shell.recover.salvage")}
            </Button>
            <p className="-mt-1 text-[0.9375rem] text-mist">
              {t("shell.recover.salvageNote", {
                tasks: salvaged.tasks.length,
                journeys: salvaged.journeys.length,
              })}
            </p>
          </>
        )}
        <Button
          variant={salvaged ? "secondary" : "primary"}
          disabled={busy}
          onClick={() => downloadText(`nocturne-damaged-${new Date().toISOString().slice(0, 10)}.json`, recovery.raw)}
        >
          {t("shell.recover.download")}
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const text = await pickTextFile();
              if (text !== null) setNotBackup(!(await restoreBackup(text)));
            })
          }
        >
          {t("shell.recover.restore")}
        </Button>
        {notBackup && (
          <p role="alert" className="text-[0.9375rem] text-signal">
            {t("shell.recover.notBackup")}
          </p>
        )}
        {confirmFresh ? (
          <div className="mt-2 border-y border-rule-soft py-4">
            <p className="text-[0.9375rem] leading-relaxed text-mist">{t("shell.recover.freshConfirm")}</p>
            <div className="mt-3 flex justify-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => setConfirmFresh(false)}>
                {t("common.cancel")}
              </Button>
              <Button variant="danger" size="sm" disabled={busy} onClick={() => run(() => recoverLocal("fresh"))}>
                {t("shell.recover.fresh")}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" disabled={busy} onClick={() => setConfirmFresh(true)}>
            {t("shell.recover.fresh")}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Only one tab drives the night (Web Locks), so two tabs never both arrive or
 * depart. A tab going to the background hands the job to a visible one;
 * the others follow its writes through storage events.
 */
function useJourneyLeader(shared: boolean, sample: boolean): boolean {
  const [leader, setLeader] = useState(() => !shared || typeof navigator === "undefined" || !navigator.locks);

  useEffect(() => {
    const locks = navigator.locks;
    // Tabs that don't share data (storage blocked) each keep their own night.
    if (!locks || !shared) return;
    // A tab looking around with examples has a night of its own, and so do the tabs that are not.
    const NAME = `nocturne:journey-daemon${sample ? ":sample" : ""}`;
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(NAME) : null;
    let release: (() => void) | null = null;
    let controller: AbortController | null = null;
    let disposed = false;

    const request = () => {
      controller = new AbortController();
      locks
        .request(NAME, { signal: controller.signal }, () => {
          if (disposed) return;
          setLeader(true);
          return new Promise<void>((resolve) => {
            release = resolve;
          });
        })
        .catch(() => {
          /* aborted on unmount */
        });
    };
    const stepDown = () => {
      if (!release) return;
      setLeader(false);
      release();
      release = null;
      request();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") stepDown();
      else if (!release) channel?.postMessage("visible");
    };
    // A visible tab is waiting: a hidden leader (throttled timers) makes way.
    const onMessage = () => {
      if (document.visibilityState === "hidden") stepDown();
    };

    request();
    channel?.addEventListener("message", onMessage);
    document.addEventListener("visibilitychange", onVisibility);
    if (document.visibilityState === "visible") channel?.postMessage("visible");
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      channel?.close();
      controller?.abort();
      (release as (() => void) | null)?.();
    };
  }, [shared, sample]);

  return leader;
}

/**
 * Keeps the night moving wherever the traveller is in the app: stations
 * arrive when their time is up, short stops depart on schedule, and the day
 * rolls over at midnight.
 */
function JourneyDaemon() {
  const lastDay = useRef(serviceDate(new Date()));
  const lastMinute = useRef(-1);
  const shared = useStore((s) => s.repo?.kind !== "memory");
  const sample = useStore((s) => s.sample);
  const leader = useJourneyLeader(shared, sample);

  useEffect(() => {
    if (!leader) return;
    const tick = () => {
      const data = useStore.getState().data;
      if (!data) return;
      const now = new Date();
      const today = serviceDate(now);
      if (today !== lastDay.current) {
        lastDay.current = today;
        ensureToday();
        return;
      }
      const active = activeSession(data.sessions);
      if (active?.resumedAt && remainingSeconds(active, now) <= 0) {
        arrive();
        notifyArrival(data, active.id);
        return;
      }
      const journey = journeyFor(data, today);
      if (journey?.phase === "stop" && journey.stopEndsAt) {
        const over = now.getTime() - new Date(journey.stopEndsAt).getTime();
        // Depart on time, but never whisk someone away who has been gone a while.
        if (over >= 0 && over < 90_000) depart();
      }
      // Once per minute, whichever second the (possibly throttled) timer lands on.
      const minute = Math.floor(now.getTime() / 60_000);
      if (minute !== lastMinute.current) {
        lastMinute.current = minute;
        // Stations whose time has passed are re-timed; nothing changes when none has.
        ensureToday();
        checkNotifications(data, now);
      }
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [leader]);

  return null;
}
