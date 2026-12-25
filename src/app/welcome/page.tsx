"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoalForm } from "@/components/lines/GoalForm";
import { QuickAddBody } from "@/components/quickadd/QuickAdd";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { Locale } from "@/core/types";
import { LOCALES, rememberLocale, useI18n, type MessageKey } from "@/i18n";
import { clearGoalDraft, readGoalDraft } from "@/lib/goal-draft";
import { finishOnboarding, loadSampleData, setWeeklyWindows, updateProfile } from "@/state/actions";

type Preset = { id: string; label: MessageKey; windows: { start: string; end: string }[] };

const PRESETS: Preset[] = [
  { id: "split", label: "onboarding.presetSplit", windows: [{ start: "17:00", end: "18:30" }, { start: "19:40", end: "23:30" }] },
  { id: "evening", label: "onboarding.presetEvening", windows: [{ start: "19:00", end: "22:00" }] },
  { id: "late", label: "onboarding.presetLate", windows: [{ start: "21:00", end: "00:30" }] },
];

/**
 * First run: when you can study, then what for. The second answer is planned
 * into the first on the spot, so setting up already ends with a real plan.
 */
export default function WelcomePage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [step, setStep] = useState<"when" | "goal" | "task">("when");
  const [preset, setPreset] = useState("split");
  const [everyDay, setEveryDay] = useState(true);
  // The page renders only in the browser (DataGate), so storage can be read at once.
  const [draft] = useState(readGoalDraft);

  function chooseTime() {
    const p = PRESETS.find((x) => x.id === preset)!;
    setWeeklyWindows(p.windows.map((w) => ({ ...w, days: everyDay ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5] })));
    setStep("goal");
  }

  function finish() {
    clearGoalDraft();
    finishOnboarding();
    router.replace("/tonight");
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:pt-10">
      <div className="flex h-11 items-center justify-between">
        {step === "when" ? (
          <span className="text-lg font-extrabold tracking-tight">Nocturne</span>
        ) : (
          <button
            type="button"
            onClick={() => setStep(step === "task" ? "goal" : "when")}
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
          className="h-11 rounded-lg bg-transparent px-2 text-right text-[0.9375rem] text-paper-dim hover:text-paper [&>option]:bg-night-800"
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
          <h1 className="font-display text-[1.875rem] leading-tight">{t("onboarding.whenQ")}</h1>
          <p className="mt-2 leading-relaxed text-paper-dim">{t("onboarding.whenHint")}</p>
          <div className="mt-7 space-y-2" role="radiogroup" aria-label={t("onboarding.whenQ")}>
            {PRESETS.map((p) => {
              const on = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPreset(p.id)}
                  className={`flex min-h-16 w-full items-center gap-4 rounded-xl px-4 text-left transition-colors ${on ? "bg-night-700" : "bg-night-850 hover:bg-night-800"}`}
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-lamp" : "border-haze"}`} aria-hidden>
                    {on && <span className="h-2.5 w-2.5 rounded-full bg-lamp" />}
                  </span>
                  <span className="flex-1 font-semibold">{t(p.label)}</span>
                  <span className="text-right text-[0.9375rem] leading-snug tabular text-paper-dim">
                    {p.windows.map((w) => (
                      <span key={w.start} className="block">
                        {w.start}–{w.end}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex gap-2">
            {[true, false].map((all) => (
              <button
                key={String(all)}
                type="button"
                aria-pressed={everyDay === all}
                onClick={() => setEveryDay(all)}
                className={`min-h-11 rounded-lg px-5 text-[0.9375rem] font-medium transition-colors ${everyDay === all ? "bg-paper text-night-950" : "bg-night-800 text-paper-dim hover:bg-night-700"}`}
              >
                {t(all ? "onboarding.everyDay" : "onboarding.weekdays")}
              </button>
            ))}
          </div>
          <Button variant="primary" size="lg" className="mt-10 w-full" onClick={chooseTime}>
            {t("onboarding.next")}
          </Button>
          <button
            type="button"
            onClick={async () => {
              await loadSampleData();
              finish();
            }}
            className="mt-3 min-h-11 w-full text-[0.9375rem] text-mist hover:text-paper"
          >
            {t("onboarding.sample")}
          </button>
        </section>
      )}

      {step === "goal" && (
        <section className="mt-6">
          <h1 className="font-display text-[1.875rem] leading-tight">{t("goal.start")}</h1>
          <p className="mb-8 mt-2 leading-relaxed text-paper-dim">{t("goal.startNote")}</p>
          <GoalForm onDone={finish} initial={draft} />
          <button type="button" onClick={() => setStep("task")} className="mt-3 min-h-11 w-full text-[0.9375rem] text-mist hover:text-paper">
            {t("goal.skipGoal")}
          </button>
        </section>
      )}

      {step === "task" && (
        <section className="mt-6">
          <h1 className="mb-6 font-display text-[1.875rem] leading-tight">{t("quickadd.placeholder")}</h1>
          <QuickAddBody initialText="" onDone={finish} askFeel={false} />
          <button type="button" onClick={finish} className="mt-6 min-h-11 w-full text-[0.9375rem] text-mist hover:text-paper">
            {t("onboarding.skip")}
          </button>
        </section>
      )}
    </main>
  );
}
