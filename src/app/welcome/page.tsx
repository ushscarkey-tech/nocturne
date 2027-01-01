"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoalForm } from "@/components/lines/GoalForm";
import { QuickAddBody } from "@/components/quickadd/QuickAdd";
import { PassingLine } from "@/components/rail/StationHeader";
import { Place } from "@/components/shell/MainFrame";
import { Button, pressFeel } from "@/components/ui/Button";
import { Chip } from "@/components/ui/controls";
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

/** A clock time on a line from 16:00 to 02:00, in percent. */
const place = (hm: string) => {
  const [h, m] = hm.split(":").map(Number);
  return (((h < 12 ? h + 24 : h) * 60 + m - 960) / 600) * 100;
};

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
    <>
      <Place name="tasks" />
      <main className="relative mx-auto min-h-dvh w-full max-w-xl px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:pt-10">
      <div className="flex h-11 items-center justify-between">
        {step === "when" ? (
          <span className="font-sign text-[0.9375rem] font-light tracking-[0.34em] text-paper-dim">NOCTURNE</span>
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
          <div role="radiogroup" aria-label={t("onboarding.whenQ")}>
            {PRESETS.map((p, i) => {
              const on = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    pressFeel("quiet");
                    setPreset(p.id);
                  }}
                  className="block w-full animate-[deal_620ms_var(--ease-glide)_both] border-b border-rule-soft py-5 text-left"
                  style={{ animationDelay: `${120 + i * 90}ms` }}
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span className={`text-[1.25rem] transition-colors ${on ? "text-paper" : "text-mist"}`}>{t(p.label)}</span>
                    <span className={`figure text-[1.125rem] transition-colors ${on ? "text-paper" : "text-mist"}`}>{p.windows.map((w) => `${w.start}–${w.end}`).join("  ")}</span>
                  </span>
                  {/* four in the afternoon to two at night */}
                  <span className="relative mt-4 block h-6" aria-hidden>
                    <span className="absolute inset-x-0 top-1/2 h-px bg-rule-soft" />
                    {p.windows.map((w) => (
                      <span
                        key={w.start}
                        className={`absolute inset-y-0 rounded-[5px] bg-[radial-gradient(70%_120%_at_50%_110%,#ffdf9f,#d99a4e_52%,#8a5a30)] transition-opacity duration-500 ${on ? "opacity-100 shadow-[0_0_18px_-2px_rgb(255_200_120/0.5)]" : "opacity-25"}`}
                        style={{ left: `${place(w.start)}%`, width: `${place(w.end) - place(w.start)}%` }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex gap-2">
            {[true, false].map((all) => (
              <Chip key={String(all)} active={everyDay === all} onClick={() => setEveryDay(all)}>
                {t(all ? "onboarding.everyDay" : "onboarding.weekdays")}
              </Chip>
            ))}
          </div>
          <Button variant="primary" size="lg" className="mt-10 w-full" onClick={chooseTime}>
            {t("onboarding.next")}
          </Button>
          <Button
            variant="ghost"
            className="mt-2 w-full"
            onClick={async () => {
              await loadSampleData();
              finish();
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
