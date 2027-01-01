"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { sfx } from "@/audio/sfx";
import type { CarriageId, FocusLevel } from "@/core/types";
import { Button, pressFeel } from "@/components/ui/Button";
import { useI18n, type MessageKey } from "@/i18n";
import { haptic } from "@/lib/haptics";
import { usePrefersReducedMotion } from "@/lib/hooks";

/** choose: nothing issued yet. printing: on its way out of the slot. out: in your hand. */
export type Issuing = "choose" | "printing" | "out";

/** A breath while the machine wakes, then how long the rollers take. */
const WAIT = 420;
const FEED = 2200;

const LEVELS: { id: FocusLevel; label: MessageKey }[] = [
  { id: "low", label: "common.low" },
  { id: "steady", label: "common.steady" },
  { id: "sharp", label: "common.sharp" },
];
const CARS: { id: CarriageId; label: MessageKey }[] = [
  { id: "quiet", label: "rail.car.quiet" },
  { id: "rain", label: "rail.car.rain" },
  { id: "tunnel", label: "rail.car.tunnel" },
  { id: "moon", label: "rail.car.moon" },
];

/**
 * The ticket machine on the platform: how you are tonight, what to hear, and
 * a brass slot the ticket is pushed out of.
 */
export function Machine({
  stage,
  focus,
  onFocus,
  carriage,
  onCarriage,
  onIssue,
  onOut,
  onAgain,
  ticket,
}: {
  stage: Issuing;
  focus: FocusLevel;
  onFocus: (v: FocusLevel) => void;
  carriage: CarriageId;
  onCarriage: (v: CarriageId) => void;
  onIssue: () => void;
  /** The ticket is all the way out. */
  onOut: () => void;
  /** Put the ticket back and choose again. */
  onAgain?: () => void;
  ticket: ReactNode;
}) {
  const { t } = useI18n();
  const reduced = usePrefersReducedMotion();
  const paper = useRef<HTMLDivElement>(null);
  const printing = stage === "printing";
  const out = useRef(onOut);
  useEffect(() => {
    out.current = onOut;
  });

  // The rollers take it out in four heavy steps (the `issue` keyframes). A tap or a key has it out at once.
  useEffect(() => {
    if (!printing) return;
    const done = () => {
      haptic("settle");
      out.current();
    };
    const timers = [setTimeout(done, reduced ? 250 : WAIT + FEED + 160)];
    if (!reduced) {
      timers.push(setTimeout(() => sfx.play("printLong", { volume: 0.6 }), WAIT));
      for (const at of [0, 0.26, 0.52, 0.78])
        timers.push(
          setTimeout(() => {
            sfx.play("clunk", { volume: 0.7 });
            haptic("tick");
          }, WAIT + at * FEED),
        );
    }
    const hurry = (e: Event) => {
      if (e instanceof KeyboardEvent && !["Escape", "Enter", " "].includes(e.key)) return;
      e.preventDefault();
      done();
    };
    // Not the press that started it.
    const arm = setTimeout(() => {
      window.addEventListener("pointerdown", hurry);
      window.addEventListener("keydown", hurry);
    }, 300);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(arm);
      window.removeEventListener("pointerdown", hurry);
      window.removeEventListener("keydown", hurry);
    };
  }, [printing, reduced]);

  // The button that issued it is gone: a keyboard goes on from the stub.
  const before = useRef(stage);
  useEffect(() => {
    if (before.current === "printing" && stage === "out" && (!document.activeElement || document.activeElement === document.body)) paper.current?.querySelector<HTMLElement>("[data-depart]")?.focus({ preventScroll: true });
    before.current = stage;
  }, [stage]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)]">
      <div className={`lacquer col-start-1 row-start-1 flex flex-col rounded-[4px] px-5 pb-9 pt-3 transition-opacity duration-700 max-[359px]:px-4 ${stage === "out" ? "pointer-events-none opacity-0" : ""}`} inert={stage !== "choose"}>
        <div className={`transition-opacity duration-300 ${stage === "choose" ? "" : "opacity-0"}`}>
          <Dial label={t("rail.dial.condition")} options={LEVELS} value={focus} onChange={onFocus} />
          <Dial label={t("rail.dial.sound")} options={CARS} value={carriage} onChange={onCarriage} />
          <Button variant="primary" size="lg" data-issue className="mt-3 w-full" onClick={onIssue}>
            {t("rail.issue")}
          </Button>
        </div>
      </div>

      {stage !== "choose" && (
        <div className={`col-start-1 row-start-1 self-end px-3 max-[359px]:px-2 ${printing ? "mb-[1.125rem] overflow-hidden pt-4" : ""}`}>
          {stage === "out" && (
            <div className={`flex animate-[fade_600ms_700ms_both] justify-center pb-1 ${onAgain ? "" : "invisible"}`}>
              <button type="button" onClick={onAgain} className="min-h-11 px-4 text-[0.9375rem] text-paper-dim hover:text-lamp">
                {t("rail.again")}
              </button>
            </div>
          )}
          <div
            ref={paper}
            inert={printing}
            className={`transition-[translate] duration-700 ease-[var(--ease-glide)] ${printing ? "" : "-translate-y-1"}`}
            style={printing ? { animation: reduced ? "fade 250ms both" : `issue ${FEED}ms linear ${WAIT}ms both` } : undefined}
          >
            {ticket}
          </div>
        </div>
      )}

      {/* The slot: a brass lip with the dark behind it. */}
      <div className={`relative z-10 col-start-1 row-start-1 mx-2 mb-2.5 h-3 self-end rounded-[2px] bg-[linear-gradient(#f0dcb2,#b3925d_38%,#7c6239_62%,#c9a873)] shadow-[0_1px_0_rgb(0_0_0/0.8),0_6px_14px_-4px_rgb(0_0_0/0.9)] transition-opacity duration-700 max-[359px]:mx-1.5 ${stage === "out" ? "opacity-0" : ""}`} aria-hidden>
        <span className="absolute inset-x-1.5 top-[3px] h-[5px] rounded-[1px] bg-[#070605] shadow-[inset_0_2px_2px_#000,0_1px_0_rgb(255_240_208/0.55)]" />
      </div>
      <p className="sr-only" aria-live="polite">
        {printing ? t("scene.printing") : ""}
      </p>
    </div>
  );
}

/** One setting of the machine: a name, and the choices with a light under the one it stands at. */
function Dial<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: MessageKey }[]; value: T; onChange: (v: T) => void }) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={label} className="flex min-h-12 items-center gap-2">
      <span className="w-[4.25rem] shrink-0 text-[0.9375rem] text-mist max-[359px]:w-[3.5rem] max-[359px]:text-[0.875rem]" aria-hidden>
        {label}
      </span>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              pressFeel("quiet");
              onChange(o.id);
            }}
            className={`relative grid min-h-11 min-w-0 flex-1 place-items-center whitespace-nowrap pb-1 text-[0.9375rem] transition-colors duration-300 max-[359px]:text-[0.875rem] ${on ? "text-paper" : "text-mist hover:text-paper-dim"}`}
          >
            {t(o.label)}
            <span className={`absolute inset-x-1.5 bottom-1.5 h-px transition-[background-color,box-shadow] duration-500 ${on ? "bg-[#ffe2b0] shadow-[0_0_14px_2px_rgb(255_206_136/0.5)]" : "bg-rule-soft"}`} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
