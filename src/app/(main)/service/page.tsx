"use client";

import { useState } from "react";
import {
  availabilityForDate,
  MIN_USEFUL_MINUTES,
  totalMinutes,
  windowProblem,
  type WindowProblem,
} from "@/core/availability";
import { addDays, serviceDate } from "@/core/time";
import type { StudyWindow, WindowKind } from "@/core/types";
import { Back } from "@/components/rail/Back";
import { Plate } from "@/components/rail/Plate";
import { PassingLine } from "@/components/rail/StationHeader";
import { Button } from "@/components/ui/Button";
import { Field, Toggle } from "@/components/ui/controls";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { deleteWindow, saveWindow, saveWindows } from "@/state/actions";
import { useData } from "@/state/store";
import { useI18n } from "@/i18n";

const WEEK = [1, 2, 3, 4, 5, 6, 0];

type Editor =
  | { mode: "weekly"; window?: StudyWindow; days: number[] }
  | { mode: "exception"; window?: StudyWindow; kind: WindowKind };

/** A window in minutes from its day's midnight; past-midnight hours run on. */
function span(w: StudyWindow): { start: number; end: number } {
  const min = (hm: string) => {
    const [h, m] = hm.split(":").map(Number);
    return h * 60 + m + (h < 4 ? 1440 : 0);
  };
  const start = min(w.startTime);
  const end = min(w.endTime);
  return { start, end: end > start ? end : end + 1440 };
}

export default function ServicePage() {
  const data = useData();
  const { t, fmt } = useI18n();
  const [editor, setEditor] = useState<Editor | null>(null);
  const today = serviceDate(new Date());
  const weekly = data.windows.filter((w) => w.recurring);
  const exceptions = data.windows
    .filter((w) => !w.recurring && w.specificDate && w.specificDate >= today)
    .sort((a, b) =>
      `${a.specificDate}${a.startTime}`.localeCompare(
        `${b.specificDate}${b.startTime}`,
      ),
    );
  const weekMinutes = Array.from({ length: 7 }, (_, i) =>
    totalMinutes(availabilityForDate(data.windows, addDays(today, i))),
  ).reduce((a, b) => a + b, 0);

  // The chart runs from the earliest start to the latest end, in whole hours.
  const spans = weekly.map(span);
  const from = Math.min(16 * 60, ...spans.map((s) => Math.floor(s.start / 60) * 60));
  const to = Math.max(24 * 60, ...spans.map((s) => Math.ceil(s.end / 60) * 60));
  const every = to - from > 12 * 60 ? 180 : 120;
  const ticks = Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every);
  const x = (m: number) => `${((m - from) / (to - from)) * 100}%`;

  return (
    <div>
      <Back href="/settings">{t("shell.account")}</Back>
      <header className="mb-10">
        <div className="flex items-end justify-between gap-5">
          <h1 className="font-display text-[2rem] leading-none lg:text-[2.5rem]">{t("service.title")}</h1>
          <Button variant="secondary" size="sm" onClick={() => setEditor({ mode: "weekly", days: [1, 2, 3, 4, 5] })}>
            {t("service.addWindow")}
          </Button>
        </div>
        <PassingLine className="mt-5" />
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-x-20">
        {/* The week as a working timetable: days down, hours across. */}
        <section aria-label={t("service.everyWeek")}>
          <div className="relative ml-9 mr-12 h-7" aria-hidden>
            {ticks.map((m) => (
              <span key={m} className="figure absolute -translate-x-1/2 text-[0.9375rem] text-mist" style={{ left: x(m) }}>
                {(m / 60) % 24}
              </span>
            ))}
          </div>
          <ul>
            {WEEK.map((day, i) => (
              <li key={day} className="flex h-14 items-center border-b border-rule-soft">
                <span className="w-9 shrink-0 text-paper-dim">{fmt.weekdayOf(day).slice(0, 3)}</span>
                <div className="relative h-full min-w-0 flex-1">
                  {ticks.map((m) => (
                    <span key={m} className="absolute inset-y-0 w-px bg-rule-soft/60" style={{ left: x(m) }} aria-hidden />
                  ))}
                  {weekly
                    .filter((w) => w.dayOfWeek === day)
                    .map((w) => {
                      const s = span(w);
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setEditor({ mode: "weekly", window: w, days: [day] })}
                          className="group absolute inset-y-0 flex items-center"
                          style={{ left: x(s.start), width: `${((s.end - s.start) / (to - from)) * 100}%` }}
                          aria-label={t("service.windowLabel", { day: fmt.weekdayOf(day), start: w.startTime, end: w.endTime, paused: w.enabled ? "" : t("service.paused") })}
                        >
                          <span
                            className={`h-7 w-full origin-left animate-[rule-in_800ms_var(--ease-glide)_both] rounded-[5px] transition-shadow group-hover:shadow-[inset_0_0_0_1px_#ffe2b0] ${w.enabled ? "bg-[radial-gradient(70%_120%_at_50%_110%,#ffdf9f,#d99a4e_52%,#8a5a30)] shadow-[0_0_18px_-4px_rgb(255_200_120/0.5)]" : "border border-dashed border-haze"}`}
                            style={{ animationDelay: `${i * 60}ms` }}
                          />
                        </button>
                      );
                    })}
                </div>
                <button
                  type="button"
                  onClick={() => setEditor({ mode: "weekly", days: [day] })}
                  className="ml-1 grid size-11 shrink-0 place-items-center text-mist hover:text-paper"
                  aria-label={t("service.addWindowOnDay", { day: fmt.weekdayOf(day) })}
                >
                  <Icon name="plus" size={18} />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-right text-mist">{t("service.nextSevenDays", { min: fmt.duration(weekMinutes) })}</p>
        </section>

        <section className="mt-12 lg:mt-7">
          <Plate>{t("service.oneOffChanges")}</Plate>
          <ul>
            {exceptions.map((w) => (
              <li key={w.id}>
                <button type="button" onClick={() => setEditor({ mode: "exception", window: w, kind: w.kind })} className="flex min-h-14 w-full items-center justify-between gap-4 border-b border-rule-soft text-left hover:text-lamp">
                  <span>{fmt.longDate(w.specificDate!)}</span>
                  <span className={w.kind === "blocked" ? "text-signal" : "text-lamp"}>
                    {t(w.kind === "blocked" ? "service.noService" : "service.extra")} {w.startTime}–{w.endTime}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" size="sm" onClick={() => setEditor({ mode: "exception", kind: "available" })}>
              {t("service.extraTime")}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setEditor({ mode: "exception", kind: "blocked" })}>
              {t("service.blockTime")}
            </Button>
          </div>
        </section>
      </div>

      {editor && (
        <WindowEditor editor={editor} onClose={() => setEditor(null)} />
      )}
    </div>
  );
}

function WindowEditor({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const { t, fmt } = useI18n();
  const today = serviceDate(new Date());
  const w = editor.window;
  const [days, setDays] = useState<number[]>(
    editor.mode === "weekly" ? editor.days : [],
  );
  const [date, setDate] = useState(w?.specificDate ?? today);
  const [start, setStart] = useState(
    w?.startTime ??
      (editor.mode === "exception" && editor.kind === "blocked"
        ? "19:40"
        : "19:00"),
  );
  const [end, setEnd] = useState(w?.endTime ?? "22:00");
  const [enabled, setEnabled] = useState(w?.enabled ?? true);
  const [error, setError] = useState<string | null>(null);
  const isWeekly = editor.mode === "weekly";
  const kind: WindowKind =
    editor.mode === "exception" ? editor.kind : "available";

  const problemText: Record<WindowProblem, string> = {
    missing: t("service.problemMissing"),
    order: t("service.problemOrder"),
    late: t("service.problemLate"),
    short: t("service.problemShort", { n: MIN_USEFUL_MINUTES }),
  };

  function save() {
    const problem = windowProblem({ startTime: start, endTime: end });
    if (problem) {
      setError(problemText[problem]);
      return;
    }
    if (isWeekly) {
      if (days.length === 0) {
        setError(t("service.chooseAtLeastOneDay"));
        return;
      }
      if (w)
        saveWindow({
          ...w,
          dayOfWeek: days[0],
          startTime: start,
          endTime: end,
          enabled,
        });
      else
        saveWindows(
          days.map((day) => ({
            dayOfWeek: day,
            specificDate: null,
            startTime: start,
            endTime: end,
            recurring: true,
            enabled: true,
            kind: "available" as const,
          })),
        );
    } else {
      saveWindow({
        id: w?.id,
        dayOfWeek: null,
        specificDate: date,
        startTime: start,
        endTime: end,
        recurring: false,
        enabled,
        kind,
      });
    }
    onClose();
  }

  const title = isWeekly
    ? w
      ? t("service.editService")
      : t("service.addService")
    : kind === "blocked"
      ? t("service.blockTime")
      : t("service.extraTime");

  return (
    <Sheet open onClose={onClose} title={title}>
      <div className="space-y-7">
        {isWeekly ? (
          <div>
            <p className="text-[0.9375rem] text-mist">
              {w ? t("service.day") : t("service.days")}
            </p>
            <div
              className="mt-3 flex gap-1.5"
              role="group"
              aria-label={t("service.daysLabel")}
            >
              {WEEK.map((d) => {
                const on = days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setDays(
                        w
                          ? [d]
                          : on
                            ? days.filter((x) => x !== d)
                            : [...days, d],
                      )
                    }
                    className={`h-11 min-w-0 flex-1 rounded-[3px] border text-[0.9375rem] transition-colors ${on ? "border-lamp text-paper" : "border-rule-soft text-mist hover:text-paper"}`}
                  >
                    {fmt.weekdayOf(d).slice(0, 2)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <Field label={t("service.date")}>
            <input
              type="date"
              className="field tabular"
              value={date}
              min={today}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-6">
          <Field label={t("service.from")}>
            <input
              type="time"
              className="field figure text-[1.375rem]"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setError(null);
              }}
              step={300}
            />
          </Field>
          <Field label={t("service.until")}>
            <input
              type="time"
              className="field figure text-[1.375rem]"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                setError(null);
              }}
              step={300}
            />
          </Field>
        </div>
        {w && isWeekly && (
          <Toggle
            checked={enabled}
            onChange={setEnabled}
            label={t("service.running")}
          />
        )}
        {error && (
          <p role="alert" className="text-[0.9375rem] text-signal">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 pt-2">
          {w ? (
            <Button
              variant="ghost"
              onClick={() => {
                deleteWindow(w.id);
                onClose();
              }}
            >
              {t("common.delete")}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <Button variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" onClick={save}>
              {t("common.save")}
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
