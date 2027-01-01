"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { rescuePlan, type RescueStep } from "@/core/rescue";
import { serviceDate } from "@/core/time";
import type { NocturneData } from "@/core/types";
import { Button } from "@/components/ui/Button";
import { applyRescuePlan } from "@/state/actions";
import { useI18n } from "@/i18n";

/** A step's particulars; long lists fold after a few lines. */
function Lines({ lines }: { lines: string[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const FOLD = 4;
  const shown = open || lines.length <= FOLD + 1 ? lines : lines.slice(0, FOLD);
  return (
    <ul className="mt-1 space-y-0.5">
      {shown.map((line) => (
        <li key={line} className="truncate text-[0.9375rem] text-mist">
          {line}
        </li>
      ))}
      {shown.length < lines.length && (
        <li>
          <button type="button" onClick={() => setOpen(true)} className="text-[0.9375rem] text-mist underline decoration-rule underline-offset-4 hover:text-paper">
            {t("conflict.rescueMore", { n: lines.length - shown.length })}
          </button>
        </li>
      )}
    </ul>
  );
}

/**
 * When the work won't fit: not "it can't be done" but how it can. Each
 * remedy says what it costs and what it wins back; one tap applies it.
 */
export function RescuePlan({ data, now }: { data: NocturneData; now: Date }) {
  const { t, fmt } = useI18n();
  // It weighs every remedy by planning the days again, which takes a moment:
  // re-plan when the data changes, and otherwise every ten minutes, not every minute.
  const slot = Math.floor(now.getTime() / 600_000);
  const [at, setAt] = useState({ slot, now });
  if (at.slot !== slot) setAt({ slot, now });
  const wanted = useDeferredValue(useMemo(() => ({ data, now: at.now }), [data, at]), null);
  const plan = useMemo(() => (wanted ? rescuePlan(wanted.data, wanted.now) : null), [wanted]);
  if (!plan) return null;
  const today = serviceDate(now);
  const titleOf = (id: string) => data.tasks.find((x) => x.id === id)?.title ?? "—";
  const day = (date: string) => `${fmt.relativeDay(today, date)} · ${fmt.shortDate(date)}`;

  // Nothing left to offer: the figures and the choices below speak for themselves.
  if (plan.steps.length === 0 && plan.left > 0) return null;
  if (plan.steps.length === 0) {
    return (
      <section>
        <p className="text-paper-dim">{t("conflict.rescueReplan")}</p>
        <Button variant="primary" size="sm" className="mt-4" onClick={() => applyRescuePlan([])}>
          {t("conflict.rescueReplanButton")}
        </Button>
      </section>
    );
  }

  const label = (s: RescueStep) =>
    s.kind === "shortStops"
      ? t("conflict.rescueShortStops")
      : s.kind === "extraTime"
        ? t("conflict.rescueExtraTime")
        : s.kind === "trim"
          ? t("conflict.rescueTrim")
          : t("conflict.rescuePostpone");

  const details = (s: RescueStep): string[] =>
    s.kind === "shortStops"
      ? [t("conflict.rescueShortStopsDetail")]
      : s.kind === "extraTime"
        ? s.windows.map((w) => `${day(w.date)}  ${w.start}–${w.end}  (${fmt.duration(w.minutes)})`)
        : s.kind === "trim"
          ? s.cuts.map((c) => `${titleOf(c.taskId)}  ${fmt.duration(c.from)} → ${fmt.duration(c.to)}`)
          : [
              ...s.windows.map((w) => `${t("conflict.rescueStudy")} ${day(w.date)}  ${w.start}–${w.end}  (${fmt.duration(w.minutes)})`),
              ...s.moves.map((m) => `${titleOf(m.taskId)}  ${fmt.shortDate(m.from)} → ${day(m.to)}`),
            ];

  return (
    <section aria-labelledby="rescue-title">
      <p id="rescue-title" className="text-[1.0625rem] leading-relaxed text-paper">
        {t(plan.left === 0 ? "conflict.rescueLead" : "conflict.rescueLeadPartial", {
          date: fmt.shortDate(plan.deadline),
          min: fmt.duration(plan.shortfall),
        })}
      </p>
      <ol className="mt-4 divide-y divide-rule-soft border-y border-rule-soft">
        {plan.replan > 0 && (
          <li className="flex items-baseline justify-between gap-3 py-4">
            <span>{t("conflict.rescueReplanButton")}</span>
            <span className="shrink-0 text-lamp">{t("conflict.rescueGain", { min: fmt.duration(plan.replan) })}</span>
          </li>
        )}
        {plan.steps.map((s) => (
          <li key={s.kind} className="py-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p>{label(s)}</p>
                <span className="shrink-0 text-lamp">{t("conflict.rescueGain", { min: fmt.duration(s.gain) })}</span>
              </div>
              <Lines lines={details(s)} />
              {plan.steps.length > 1 && (
                <button
                  type="button"
                  onClick={() => applyRescuePlan([s])}
                  className="mt-1.5 min-h-11 text-[0.9375rem] text-mist hover:text-paper"
                >
                  {t("conflict.rescueApply")}
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {plan.left > 0 && <p className="mt-4 leading-relaxed text-signal">{t("conflict.rescueStill", { min: fmt.duration(plan.left) })}</p>}
      <Button variant="primary" size="sm" className="mt-5" onClick={() => applyRescuePlan(plan.steps)}>
        {t("conflict.rescueApplyAll")}
      </Button>
    </section>
  );
}
