"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { scheduleFor } from "@/core/allocate";
import { groupTasks } from "@/core/lists";
import { addDays, serviceDate } from "@/core/time";
import type { DateKey, Task } from "@/core/types";
import { feelPreset, useFeelStep } from "@/components/quickadd/FeelSheet";
import { useQuickAdd } from "@/components/quickadd/QuickAdd";
import { Plate } from "@/components/rail/Plate";
import { StationHeader } from "@/components/rail/StationHeader";
import { draftFrom, TaskForm } from "@/components/tasks/TaskForm";
import { TaskRow } from "@/components/tasks/TaskRow";
import { Button, pressFeel } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useI18n } from "@/i18n";
import { useNow } from "@/lib/hooks";
import { useForecast } from "@/lib/use-planner";
import { createTask } from "@/state/actions";
import { useData } from "@/state/store";

export default function TasksPage() {
  return (
    <Suspense>
      <TasksView />
    </Suspense>
  );
}

/** The departure board: everything there is to do, in the order it leaves. */
function TasksView() {
  const data = useData();
  const router = useRouter();
  const params = useSearchParams();
  const { t, fmt } = useI18n();
  const now = useNow(60_000);
  const today = serviceDate(now);
  const forecast = useForecast(data, now);
  const [formOpen, setFormOpen] = useState(params.get("new") === "1");
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<DateKey | null>(null);
  const [showDone, setShowDone] = useState(false);

  const groups = useMemo(() => groupTasks(data.tasks, data.sessions, today), [data.tasks, data.sessions, today]);
  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(today, i);
        const plan = forecast.days.find((d) => d.date === date);
        const minutes = plan ? [...Object.values(plan.allocations), ...Object.values(plan.committed)].reduce((a, m) => a + m, 0) : 0;
        return { date, minutes: Math.round(minutes), due: data.tasks.some((x) => x.status === "active" && !x.recurrence && x.deadline === date) };
      }),
    [forecast, today, data.tasks],
  );

  const q = query.trim().toLowerCase();
  const pass = (x: Task) => {
    if (q) {
      const goal = data.lines.find((l) => l.id === x.lineId)?.title ?? "";
      if (!`${x.title} ${x.description} ${goal} ${(x.steps ?? []).map((s) => s.title).join(" ")}`.toLowerCase().includes(q)) return false;
    }
    return !day || x.deadline === day || scheduleFor(forecast, x.id).some((s) => s.date === day);
  };
  const filtering = !!q || !!day;
  const sections = (
    [
      ["inbox", t("tasksPage.inbox"), groups.inbox],
      ["today", t("tasksPage.today"), groups.today],
      ["upcoming", t("tasksPage.upcoming"), groups.upcoming],
      ["someday", t("tasksPage.someday"), groups.someday],
    ] as const
  )
    .map(([id, title, list]) => ({ id, title, list: list.filter(pass) }))
    .filter((s) => s.list.length > 0);
  const done = groups.done.filter(pass);
  const empty = !data.tasks.some((x) => x.status !== "archived");

  function closeForm() {
    setFormOpen(false);
    if (params.get("new")) router.replace("/tasks");
  }

  return (
    <div>
      <StationHeader at={1}>
        {!empty && (
          <label className="group flex h-11 min-w-0 flex-1 items-center justify-end gap-2 text-mist focus-within:text-paper sm:max-w-[18rem]">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("rail.search")}
              aria-label={t("rail.search")}
              enterKeyHint="search"
              className="h-full w-full min-w-0 max-w-[9rem] border-b border-transparent bg-transparent text-right text-base font-light transition-[max-width,border-color] duration-500 placeholder:text-mist focus:max-w-full focus:border-rule focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            <Icon name="search" size={20} className="shrink-0" />
          </label>
        )}
      </StationHeader>

      {!empty && <Week days={week} selected={day} onSelect={(d) => setDay(d === day ? null : d)} />}

      {empty && (
        <div className="grid justify-items-center pt-[22vh]">
          <Button variant="primary" size="lg" onClick={() => useQuickAdd.getState().show()}>
            {t("rail.addTask")}
          </Button>
        </div>
      )}

      {/* Wide screens: trays side by side. */}
      <div className="lg:columns-2 lg:gap-x-16">
        {sections.map((s) => (
          <section key={s.id} className="mb-10 lg:break-inside-avoid" aria-labelledby={`tray-${s.id}`}>
            <Plate id={`tray-${s.id}`} count={s.list.length}>
              {s.title}
            </Plate>
            <ul>
              {s.list.map((x, i) => (
                <TaskRow key={x.id} task={x} today={today} index={i} />
              ))}
            </ul>
          </section>
        ))}
        {filtering && sections.length === 0 && done.length === 0 && <p className="py-10 text-center text-mist">{day ? `${fmt.shortDate(day)} · 0` : `“${query}” · 0`}</p>}

        {done.length > 0 && (
          <section className="mb-10 lg:break-inside-avoid">
            <button
              type="button"
              onClick={() => {
                pressFeel("quiet");
                setShowDone((v) => !v);
              }}
              aria-expanded={showDone || filtering}
              className="flex min-h-11 w-full items-baseline justify-between border-b border-rule-soft pb-2.5 text-mist transition-colors hover:text-paper"
            >
              <span>{t("tasksPage.completed")}</span>
              <span className="figure text-lg">{done.length}</span>
            </button>
            {(showDone || filtering) && (
              <ul>
                {done.map((x, i) => (
                  <TaskRow key={x.id} task={x} today={today} index={i} />
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <Sheet open={formOpen} onClose={closeForm} title={t("tasksPage.newTask")}>
        <TaskForm
          initial={draftFrom()}
          lines={data.lines}
          submitLabel={t("quickadd.confirm")}
          onCancel={closeForm}
          feel={false}
          onSubmit={(d) => {
            const task = createTask(d);
            closeForm();
            useFeelStep.getState().ask(task, feelPreset(data, d));
          }}
        />
      </Sheet>
    </div>
  );
}

/** The week as a train going by at night: seven windows, each lit by how much is in it. */
function Week({ days, selected, onSelect }: { days: { date: DateKey; minutes: number; due: boolean }[]; selected: DateKey | null; onSelect: (d: DateKey) => void }) {
  const { t, fmt } = useI18n();
  const most = Math.max(90, ...days.map((d) => d.minutes));
  return (
    <div role="group" aria-label={t("rail.week")} className="mb-10 grid grid-cols-7 gap-2 sm:gap-3">
      {days.map((d, i) => {
        const on = selected === d.date;
        const load = d.minutes / most;
        return (
          <button
            key={d.date}
            type="button"
            aria-pressed={on}
            aria-label={`${fmt.longDate(d.date)}, ${fmt.duration(d.minutes)}`}
            onClick={() => {
              pressFeel("quiet");
              onSelect(d.date);
            }}
            className={`group flex min-w-0 flex-col items-center gap-2 transition-opacity duration-300 ${selected && !on ? "opacity-45" : ""}`}
          >
            <span className="relative block h-16 w-full overflow-hidden rounded-[9px] bg-[#0a0b0c] shadow-[inset_0_0_0_1px_rgb(226_214_190/0.16)] lg:h-20">
              <span
                className="absolute inset-0 animate-[fade_1200ms_ease-out_both] bg-[radial-gradient(90%_75%_at_50%_100%,#ffdf9f,#d99a4e_46%,rgb(120_70_30/0.5)_78%,transparent)]"
                style={{ opacity: d.minutes ? 0.16 + load * 0.84 : 0, animationDelay: `${150 + i * 90}ms` }}
              />
              <span className={`absolute inset-0 rounded-[9px] transition-shadow ${on ? "shadow-[inset_0_0_0_1px_#ffe2b0]" : ""}`} />
            </span>
            <span className={`text-[0.875rem] leading-none ${i === 0 || on ? "text-paper" : "text-mist"}`}>{i === 0 ? t("common.today") : fmt.weekday(d.date).slice(0, 3)}</span>
            <span className="figure text-[0.9375rem] leading-none text-mist">{d.minutes ? `${Math.floor(d.minutes / 60)}:${String(d.minutes % 60).padStart(2, "0")}` : "–"}</span>
            <span className={`size-1 rounded-full ${d.due ? "bg-signal" : ""}`} />
          </button>
        );
      })}
    </div>
  );
}
