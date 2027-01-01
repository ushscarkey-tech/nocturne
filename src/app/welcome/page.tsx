"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoalForm } from "@/components/lines/GoalForm";
import { QuickAddBody } from "@/components/quickadd/QuickAdd";
import { PassingLine } from "@/components/rail/StationHeader";
import { HoursEditor, type Hours } from "@/components/service/HoursEditor";
import { Place } from "@/components/shell/MainFrame";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/controls";
import { Icon } from "@/components/ui/Icon";
import { MIN_USEFUL_MINUTES, windowProblem, type WindowProblem } from "@/core/availability";
import type { Locale } from "@/core/types";
import { LOCALES, rememberLocale, useI18n, type MessageKey } from "@/i18n";
import { clearGoalDraft, readGoalDraft } from "@/lib/goal-draft";
import { finishOnboarding, setWeeklyWindows, updateProfile } from "@/state/actions";
import { enterSample } from "@/state/session";
import { useData } from "@/state/store";

const PROBLEM: Record<WindowProblem, MessageKey> = {
  missing: "service.problemMissing",
  order: "service.problemOrder",
  late: "service.problemLate",
  short: "service.problemShort",
};
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 0];

/** Somewhere to start from; every time and day can then be changed. */
const PRESETS: { label: MessageKey; windows: [start: string, end: string][] }[] = [
  { label: "onboarding.presetEvening", windows: [["19:00", "22:00"]] },
  { label: "onboarding.presetSplit", windows: [["17:00", "18:30"], ["19:40", "23:30"]] },
  { label: "onboarding.presetLate", windows: [["21:00", "00:30"]] },
];
const hoursOf = (windows: [string, string][]): Hours[] => windows.map(([start, end], id) => ({ id, start, end, days: EVERY_DAY }));

/**
 * First run: when you can study, then what for. The second answer is planned
 * into the first on the spot, so setting up already ends with a real plan.
 */
export default function WelcomePage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  // Someone already set up (the front page's planner leads here) keeps the hours they have.
  const settled = useData().profile.onboardedAt !== null;
  const [step, setStep] = useState<"when" | "goal" | "task">(settled ? "goal" : "when");
  const [hours, setHours] = useState<Hours[]>(() => hoursOf(PRESETS[0].windows));
  const [error, setError] = useState<string | null>(null);
  // The page renders only in the browser (DataGate), so storage can be read at once.
  const [draft] = useState(readGoalDraft);

  function chooseTime() {
    for (const h of hours) {
      const problem = windowProblem({ startTime: h.start, endTime: h.end });
      if (problem) return setError(t(PROBLEM[problem], { n: MIN_USEFUL_MINUTES }));
      if (h.days.length === 0) return setError(t("service.chooseAtLeastOneDay"));
    }
    setWeeklyWindows(hours);
    setStep("goal");
  }

  function finish() {
    clearGoalDraft();
    finishOnboarding();
    router.replace("/tonight");
  }

  return (
    <>
      <Place name="tasks" />
      <main className="relative mx-auto min-h-dvh w-full max-w-xl px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[calc(var(--strip)+max(1rem,env(safe-area-inset-top)))] sm:pt-[calc(2.5rem+var(--strip))]">
      <div className="flex h-11 items-center justify-between">
        {step === "when" ? (
          <span className="font-sign text-[0.9375rem] font-light tracking-[0.34em] text-paper-dim">NOCTURNE</span>
        ) : (
          <button
            type="button"
            onClick={() => (step === "task" ? setStep("goal") : settled ? router.replace("/tonight") : setStep("when"))}
            className="-ml-1 inline-flex min-h-11 items-center gap-1 text-[0.9375rem] text-mist hover:text-paper"
          >
            <Icon name="back" size={18} /> {t("common.back")}
          </button>
        )}
        <select
          value={locale}
          onChange={(e) => {
            const id = e.target.value as Locale;
            rememberLocale(id);
            updateProfile({ locale: id });
          }}
          aria-label={t("onboarding.language")}
          className="h-11 bg-transparent px-2 text-right text-[0.9375rem] text-paper-dim hover:text-paper [&>option]:bg-night-800"
        >
          {LOCALES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      {step === "when" && (
        <section className="mt-10">
          <h1 className="animate-[lit_900ms_var(--ease-glide)_both] font-display text-[2rem] leading-tight">{t("onboarding.whenQ")}</h1>
          <PassingLine className="mt-5" />
          <div className="mt-5 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Chip
                key={p.label}
                active={hours.length === p.windows.length && p.windows.every(([start, end], i) => hours[i].start === start && hours[i].end === end)}
                onClick={() => {
                  setError(null);
                  setHours(hoursOf(p.windows));
                }}
              >
                {t(p.label)}
              </Chip>
            ))}
          </div>
          <div className="mt-2">
            <HoursEditor
              value={hours}
              onChange={(next) => {
                setError(null);
                setHours(next);
              }}
            />
          </div>
          {error && (
            <p role="alert" className="mt-4 text-[0.9375rem] text-signal">
              {error}
            </p>
          )}
          <Button variant="primary" size="lg" className="mt-8 w-full" onClick={chooseTime}>
            {t("onboarding.next")}
          </Button>
          <Button
            variant="ghost"
            className="mt-2 w-full"
            onClick={async () => {
              await enterSample();
              router.replace("/tonight");
            }}
          >
            {t("onboarding.sample")}
          </Button>
        </section>
      )}

      {step === "goal" && (
        <section className="mt-6">
          <h1 className="mb-8 font-display text-[2rem] leading-tight">{t("goal.start")}</h1>
          <GoalForm onDone={finish} initial={draft} />
          <Button variant="ghost" className="mt-3 w-full" onClick={() => setStep("task")}>
            {t("goal.skipGoal")}
          </Button>
        </section>
      )}

      {step === "task" && (
        <section className="mt-6">
          <h1 className="mb-6 font-display text-[2rem] leading-tight">{t("quickadd.placeholder")}</h1>
          <QuickAddBody initialText="" onDone={finish} askFeel={false} />
          <Button variant="ghost" className="mt-3 w-full" onClick={finish}>
            {t("onboarding.skip")}
          </Button>
        </section>
      )}
      </main>
    </>
  );
}
