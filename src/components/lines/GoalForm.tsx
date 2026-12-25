"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState, type FormEvent } from "react";
import { arrivalForecast } from "@/core/arrival";
import { stopsOf } from "@/core/availability";
import { addGoal, goalStatus, parseScope, reviewMinutes, type GoalDraft } from "@/core/goal";
import { forecast } from "@/core/planner";
import { diffDays, serviceDate } from "@/core/time";
import type { Line } from "@/core/types";
import { Button } from "@/components/ui/Button";
import { Field, Toggle } from "@/components/ui/controls";
import { useI18n } from "@/i18n";
import type { StoredGoalDraft } from "@/lib/goal-draft";
import { createGoal } from "@/state/actions";
import { useData } from "@/state/store";
import { ScopeField } from "./ScopeField";

/**
 * A goal in one form: its name, its day, and everything to finish before it.
 * The answer to "will I make it?" is worked out with the real planner as it
 * is typed, so nothing is promised that the plan would not keep.
 */
export function GoalForm({ onDone, initial }: { onDone: (line: Line) => void; /** Typed on the front page. */ initial?: StoredGoalDraft | null }) {
  const { t } = useI18n();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? "");
  const [text, setText] = useState(initial?.scope ?? "");
  const [each, setEach] = useState(60);
  const [review, setReview] = useState(true);
  const [error, setError] = useState(false);
  const today = serviceDate(new Date());
  const items = useMemo(() => parseScope(text, each), [text, each]);
  const canReview = !!targetDate && items.length > 1 && diffDays(today, targetDate) >= 2;
  const name = title.trim();

  const goal: GoalDraft = {
    title: name,
    targetDate: targetDate && targetDate >= today ? targetDate : null,
    items,
    review: canReview && review ? t("goal.reviewTask", { goal: name || t("lines.title") }) : null,
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name) {
      setError(true);
      return;
    }
    onDone(createGoal(goal));
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_11rem] sm:gap-4">
        <Field label={t("goal.nameQ")}>
          <input
            className="field"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError(false);
            }}
            placeholder={t("lines.namePlaceholder")}
            aria-invalid={error}
          />
        </Field>
        <Field label={t("goal.dateQ")}>
          <input type="date" className="field tabular" value={targetDate} min={today} onChange={(e) => setTargetDate(e.target.value)} />
        </Field>
      </div>
      <div>
        <p className="text-[0.9375rem] font-medium text-paper-dim">{t("goal.scopeQ")}</p>
        <ScopeField text={text} onText={setText} each={each} onEach={setEach} items={items} />
      </div>
      {canReview && <Toggle checked={review} onChange={setReview} label={t("goal.review")} description={t("goal.reviewNote", { min: reviewMinutes(items) })} />}
      {goal.targetDate && items.length > 0 && <Preview goal={goal} />}
      {error && (
        <p role="alert" className="text-[0.9375rem] text-signal">
          {t("goal.needName")}
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" className="w-full">
        {t("goal.create")}
      </Button>
    </form>
  );
}

/** What the planner makes of the goal as it stands. */
function Preview({ goal }: { goal: GoalDraft }) {
  const data = useData();
  const { t, fmt } = useI18n();
  const key = useDeferredValue(JSON.stringify(goal));
  const status = useMemo(() => {
    const now = new Date();
    const today = serviceDate(now);
    const next = addGoal(data, JSON.parse(key) as GoalDraft, now, today);
    const f = forecast({ tasks: next.data.tasks, windows: next.data.windows, sessions: next.data.sessions, userId: data.profile.id, stops: stopsOf(data.profile) }, now);
    return goalStatus(next.line, next.data.tasks, arrivalForecast(f, next.data.tasks, today), today);
  }, [data, key]);

  if (!data.windows.some((w) => w.enabled && w.kind === "available")) {
    return (
      <div className="rounded-lg bg-night-800 p-4 text-[0.9375rem] text-paper-dim">
        {t("goal.noTime")}{" "}
        <Link href="/service" className="font-medium text-paper underline underline-offset-4">
          {t("goal.setTime")}
        </Link>
      </div>
    );
  }
  const early = status.finishes && goal.targetDate ? diffDays(status.finishes, goal.targetDate) : 0;
  const short = status.state === "short";
  return (
    <div className={`rounded-lg p-4 ${short ? "bg-signal/15" : "bg-night-700"}`} aria-live="polite">
      <p className="text-lg font-bold">
        {short ? t("goal.short", { min: status.short }) : t("goal.fits", { date: status.finishes ? fmt.longDate(status.finishes) : fmt.longDate(goal.targetDate!) })}
      </p>
      <p className="mt-1 text-[0.9375rem] leading-relaxed text-paper-dim">
        {short
          ? t("goal.shortNote", { date: fmt.shortDate(goal.targetDate!) })
          : early > 0
            ? t("goal.fitsNote", { min: status.perDay, n: early })
            : t("goal.fitsNoteDay", { min: status.perDay })}
      </p>
    </div>
  );
}
