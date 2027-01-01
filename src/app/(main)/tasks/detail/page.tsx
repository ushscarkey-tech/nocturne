"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { scheduleFor } from "@/core/allocate";
import { clock, serviceDate } from "@/core/time";
import { ConfirmFinish } from "@/components/journey/ConfirmFinish";
import { Back } from "@/components/rail/Back";
import { Plate } from "@/components/rail/Plate";
import { EstimateNote } from "@/components/tasks/EstimateNote";
import { Steps } from "@/components/tasks/Steps";
import { draftFrom, TaskForm } from "@/components/tasks/TaskForm";
import { Button } from "@/components/ui/Button";
import { MinutesInput } from "@/components/ui/controls";
import { Sheet } from "@/components/ui/Sheet";
import { useI18n } from "@/i18n";
import { useNow } from "@/lib/hooks";
import { lineColor } from "@/lib/lines";
import { lineHref } from "@/lib/paths";
import { useForecast } from "@/lib/use-planner";
import { completeTask, deleteTask, logProgress, reopenTask, updateTask } from "@/state/actions";
import { useData } from "@/state/store";

export default function TaskDetailPage() {
  return (
    <Suspense>
      <TaskDetail />
    </Suspense>
  );
}

/** One task, held close: when it is due, its steps, and when it runs. */
function TaskDetail() {
  const { t, fmt } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const data = useData();
  const now = useNow(60_000);
  const forecast = useForecast(data, now);
  const editParam = params.get("edit");
  const [editing, setEditing] = useState(editParam === "deadline" || editParam === "estimate");
  const [logging, setLogging] = useState(false);
  const [logMinutes, setLogMinutes] = useState(30);
  const task = data.tasks.find((x) => x.id === params.get("id"));
  const today = serviceDate(now);

  if (!task) {
    return (
      <div>
        <Back href="/tasks">{t("tasks.back")}</Back>
        <p className="py-10 text-center text-mist">{t("tasks.noTaskFound")}</p>
      </div>
    );
  }

  const line = data.lines.find((l) => l.id === task.lineId);
  const color = lineColor(data.lines, task.lineId) ?? "#a39b8c";
  const done = task.status === "done";
  const completed = task.recurrence ? 0 : Math.max(0, task.estimatedMinutes - task.remainingMinutes);
  const progress = task.estimatedMinutes > 0 && !task.recurrence ? completed / task.estimatedMinutes : 0;
  const tonight = data.sessions
    .filter((s) => s.taskId === task.id && s.date === today && (s.status === "planned" || s.status === "active"))
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart));
  const later = scheduleFor(forecast, task.id).filter((s) => s.date !== today);
  const history = data.sessions
    .filter((s) => s.taskId === task.id && (s.status === "done" || s.status === "partial"))
    .sort((a, b) => b.plannedStart.localeCompare(a.plannedStart));
  const unscheduled = forecast.unscheduled[task.id] ?? 0;
  const runs = [
    ...tonight.map((s) => ({ key: s.id, day: t("common.today"), at: clock(s.plannedStart), min: s.plannedMinutes })),
    ...later.slice(0, 8).map((s) => ({ key: s.date, day: fmt.relativeDay(today, s.date), at: fmt.shortDate(s.date), min: s.minutes })),
  ];

  return (
    <div className="mx-auto max-w-[60rem]">
      <Back href="/tasks">{t("tasks.back")}</Back>
      <div className="items-start gap-16 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem]">
        <article>
          <header className="animate-[lit_900ms_var(--ease-glide)_both]">
            {line && (
              <Link href={lineHref(line.id)} className="mb-1.5 inline-flex min-h-8 items-center gap-2 text-[0.9375rem] text-mist hover:text-paper">
                <span className="h-px w-5" style={{ background: color }} aria-hidden />
                {line.title}
              </Link>
            )}
            <h1 className={`break-words font-display text-[2rem] leading-[1.2] lg:text-[2.5rem] ${done ? "text-mist line-through decoration-1" : ""}`}>{task.title}</h1>
            {task.description && <p className="mt-3 whitespace-pre-line text-[1.0625rem] leading-relaxed text-paper-dim">{task.description}</p>}
          </header>

          <dl className="mt-7 grid grid-cols-3 gap-4">
            <Cell label={task.recurrence ? t("tasks.repeats") : t("rail.due")}>
              {task.recurrence ? t(task.recurrence.freq === "daily" ? "tasks.daily" : "tasks.weekly") : task.deadline ? fmt.relativeDay(today, task.deadline) : t("rail.someday")}
            </Cell>
            <Cell label={task.recurrence ? t("tasks.eachTime") : t("rail.total")}>{task.estimatedMinutes > 0 ? fmt.duration(task.estimatedMinutes) : "–"}</Cell>
            {!task.recurrence && <Cell label={t("rail.left")}>{done ? "0" : task.estimatedMinutes > 0 ? fmt.duration(task.remainingMinutes) : "–"}</Cell>}
          </dl>

          {!task.recurrence && task.estimatedMinutes > 0 && (
            <div className="relative mt-5 h-4" role="progressbar" aria-valuenow={Math.round((done ? 1 : progress) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={t("tasks.progressLabel")}>
              <span className="absolute inset-x-0 top-1/2 h-px bg-rule-soft" />
              <span className="absolute left-0 top-1/2 h-px origin-left animate-[rule-in_1200ms_var(--ease-glide)_both]" style={{ width: `${(done ? 1 : progress) * 100}%`, background: color }} />
              <span className="absolute top-1/2 h-[3px] w-6 -translate-y-1/2 rounded-full bg-[#ffe9c2] shadow-[0_0_14px_2px_rgb(255_206_136/0.55)]" style={{ left: `calc(${(done ? 1 : progress) * 100}% - ${(done ? 1 : progress) * 24}px)` }} aria-hidden />
            </div>
          )}

          <div className="mt-6 space-y-5 empty:hidden">
            {task.status === "inbox" && (
              <Button variant="primary" onClick={() => setEditing(true)}>
                {t("tasks.needsEstimate")}
              </Button>
            )}
            <ConfirmFinish tasks={[task]} compact />
            <EstimateNote taskId={task.id} />
          </div>

          <div className="mt-8">
            <Steps task={task} color={color} />
          </div>

          {task.status !== "archived" && (
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
              {done ? (
                <Button variant="secondary" onClick={() => reopenTask(task.id)}>
                  {t("tasks.reopenButton")}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => {
                    completeTask(task.id);
                    router.push("/tasks");
                  }}
                >
                  {task.recurrence ? t("rail.stopRepeat") : t("rail.done")}
                </Button>
              )}
              {task.status === "active" && !task.recurrence && (
                <Button variant="ghost" size="sm" className="!px-0" onClick={() => setLogging(true)}>
                  {t("rail.log")}
                </Button>
              )}
              <span className="flex-1" />
              <Button variant="ghost" size="sm" className="!px-0" onClick={() => setEditing(true)}>
                {t("tasks.edit")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="!px-0 !text-signal"
                onClick={() => {
                  router.push("/tasks");
                  deleteTask(task.id);
                }}
              >
                {t("common.delete")}
              </Button>
            </div>
          )}
        </article>

        {(runs.length > 0 || unscheduled > 0 || history.length > 0) && (
          <aside className="mt-12 space-y-10 lg:mt-0">
            {(runs.length > 0 || unscheduled > 0) && (
              <section>
                <Plate>{t("rail.board")}</Plate>
                {unscheduled > 0 && (
                  <Link href="/service" className="flex min-h-12 items-center border-b border-rule-soft text-signal">
                    {t("rail.short", { min: unscheduled })}
                  </Link>
                )}
                <Times rows={runs} />
              </section>
            )}
            {history.length > 0 && (
              <section>
                <Plate>{t("rail.rode")}</Plate>
                <Times rows={history.slice(0, 8).map((s) => ({ key: s.id, day: fmt.shortDate(s.date), at: clock(s.actualStart ?? s.plannedStart), min: s.completedMinutes }))} />
              </section>
            )}
          </aside>
        )}
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title={t("tasks.editingTitle")} note={task.title}>
        <TaskForm
          initial={draftFrom(task)}
          lines={data.lines}
          submitLabel={t("tasks.saveChanges")}
          focusField={editParam === "deadline" ? "deadline" : null}
          onCancel={() => setEditing(false)}
          onSubmit={(d) => {
            updateTask(task.id, d);
            setEditing(false);
          }}
        />
      </Sheet>
      <Sheet open={logging} onClose={() => setLogging(false)} title={t("rail.log")} note={task.title}>
        <div className="flex justify-center py-3">
          <MinutesInput label={t("tasks.logLabel")} value={Math.min(logMinutes, Math.max(5, task.remainingMinutes))} onChange={setLogMinutes} step={5} min={5} max={Math.max(5, task.remainingMinutes)} />
        </div>
        <Button
          variant="primary"
          size="lg"
          className="mt-6 w-full"
          onClick={() => {
            logProgress(task.id, Math.min(logMinutes, task.remainingMinutes));
            setLogging(false);
          }}
        >
          {t("tasks.logMinutes", { min: Math.min(logMinutes, task.remainingMinutes) })}
        </Button>
      </Sheet>
    </div>
  );
}

function Times({ rows }: { rows: { key: string; day: string; at: string; min: number }[] }) {
  const { fmt } = useI18n();
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.key} className="grid min-h-12 grid-cols-[1fr_auto_4.75rem] items-center gap-3 border-b border-rule-soft">
          <span className="truncate">{r.day}</span>
          <span className="figure text-mist">{r.at}</span>
          <span className="text-right text-paper-dim">{fmt.duration(r.min)}</span>
        </li>
      ))}
    </ul>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.875rem] text-mist">{label}</dt>
      <dd className="mt-0.5 truncate text-[1.1875rem] font-light">{children}</dd>
    </div>
  );
}
