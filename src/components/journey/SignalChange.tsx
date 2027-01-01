"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { useI18n } from "@/i18n";
import { useStore, type Notice } from "@/state/store";

/** While a route change settles, transit lines dim and redraw. */
export const useSignal = create<{ changing: boolean }>(() => ({ changing: false }));

export function isRouteChange(n: Notice | null): boolean {
  return !!n && n.headlineKey === "change.headline";
}

/**
 * A route change on the train is not a pop-up: a small SIGNAL CHANGE lamp
 * blinks first, the line redraws, then a short note says what moved.
 */
export function SignalChange() {
  const { t, tm } = useI18n();
  const notice = useStore((s) => s.notice);
  const dismiss = useStore((s) => s.dismissNotice);
  const [stage, setStage] = useState<{ id: number; step: "signal" | "note" } | null>(null);
  const current = isRouteChange(notice) ? notice : null;

  if (current && stage?.id !== current.id) setStage({ id: current.id, step: "signal" });
  if (!current && stage) setStage(null);

  useEffect(() => {
    if (!current) return;
    useSignal.setState({ changing: true });
    const a = setTimeout(() => setStage({ id: current.id, step: "note" }), 1100);
    const b = setTimeout(() => useSignal.setState({ changing: false }), 1500);
    const c = setTimeout(dismiss, 9000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      clearTimeout(c);
      useSignal.setState({ changing: false });
    };
  }, [current, dismiss]);

  if (!current || !stage) return null;
  const lines = current.messages ? current.messages.map(tm) : current.lines;

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(var(--strip)+max(4rem,env(safe-area-inset-top)+3.5rem))] z-40 flex justify-center px-4">
      <button type="button" role="status" onClick={dismiss} className="lacquer pointer-events-auto flex w-full max-w-sm animate-[hang_700ms_var(--ease-glide)_both] items-center gap-3 rounded-[4px] px-4 py-3.5 text-left text-[0.9375rem] leading-snug">
        <span className="motion-safe-only size-1.5 shrink-0 animate-[led_900ms_steps(1)_3] rounded-full bg-lamp shadow-[0_0_10px_2px_rgb(255_206_136/0.6)]" aria-hidden />
        <span>{stage.step === "signal" ? t("scene.signalChange") : (lines[0] ?? t("scene.routeAdjusted"))}</span>
      </button>
    </div>
  );
}
