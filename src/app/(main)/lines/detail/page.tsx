"use client";

import { feelPreset, useFeelStep } from "@/components/quickadd/FeelSheet";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { arrivalForecast } from "@/core/arrival";
import { goalStatus, parseScope } from "@/core/goal";
import { serviceDate } from "@/core/time";
import type { DateKey, Task } from "@/core/types";
import { LineForm } from "@/components/lines/LineForm";
import { DaysLeft, GoalTrack, GoalVerdict, lineTasks } from "@/components/lines/GoalTrack";
import { ScopeField } from "@/components/lines/ScopeField";
import { TaskForm, draftFrom } from "@/components/tasks/TaskForm";
import { ConflictNotice } from "@/components/tonight/ConflictNotice";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useI18n } from "@/i18n";
import { useNow } from "@/lib/hooks";
import { lineColor } from "@/lib/lines";
import { taskHref } from "@/lib/paths";
import { useConflict } from "@/lib/use-planner";
import { addGoalScope, attachTask, completeTask, createTask, deleteLine, reopenTask, saveLine } from "@/state/actions";
import { useData } from "@/state/store";

export default function LineDetailPage() {
  return (
    <Suspense>
      <LineDetail />
    </Suspense>
  );
}

function LineDetail() {
  const { t, fmt } = useI18n();
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const data = useData();
  const now = useNow(60_000);
  const today = serviceDate(now);
  const { forecast, conflict } = useConflict(data, now);
  const [sheet, setSheet] = useState<null | "edit" | "attach" | "task" | "scope" | "fix" | "delete">(null);
  const line = data.lines.find((l) => l.id === id);

  if (!line) {
    return (
      <div>
        <BackLink />
        <p className="mt-10 text-paper-dim">{t("lines.lineGone")}</p>
      </div>
    );
  }

  const tasks = lineTasks(line, data.tasks);
  const arrivals = arrivalForecast(forecast, data.tasks, today);
  const status = goalStatus(line, data.tasks, arrivals, today);
  const color = lineColor(data.lines, line.id)!;
  const planned = new Map(arrivals.arrivals.map((a) => [a.task.id, a]));
  const unattached = data.tasks.filter((x) => x.lineId !== line.id && (x.status === "active" || x.status === "inbox"));

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between">
        <BackLink />
        <Button variant="ghost" size="sm" onClick={() => setSheet("edit")}>
          {t("common.edit")}
        </Button>
      </div>

      <header className="mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h1 className="font-display min-w-0 text-3xl leading-tight">{line.title}</h1>
          <DaysLeft status={status} className="text-3xl font-bold" />
        </div>
        {line.targetDate && <p className="mt-1.5 text-mist">{fmt.longDate(line.targetDate)}</p>}
        {line.description && <p className="mt-3 max-w-xl whitespace-pre-line leading-relaxed text-paper-dim">{line.description}</p>}
      </header>

      {status.tasksTotal > 0 && (
        <section className="mt-7 rounded-xl bg-night-850 p-5 sm:p-6">
          <p className="text-xl font-bold leading-snug">
            <GoalVerdict status={status} className="!font-bold" />
          </p>
          <div className="mt-5">
            <GoalTrack tasks={tasks} status={status} color={color} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.9375rem] text-mist">
            <span>{t("goal.progress", { done: status.tasksDone, total: status.tasksTotal })}</span>
            {status.left > 0 && <span>{t("goal.left", { min: status.left })}</span>}
            {status.left > 0 && status.perDay > 0 && <span>{t("goal.perDay", { min: status.perDay })}</span>}
          </div>
          {status.state === "short" && conflict && (
            <Button variant="primary" className="mt-5" onClick={() => setSheet("fix")}>
              {t("goal.fix")}
            </Button>
          )}
        </section>
      )}

      {status.state === "done" && (
        <section className="mt-8">
          <h2 className="text-2xl font-bold">{t("goal.doneTitle")}</h2>
          <p className="mt-1 text-paper-dim">{t("goal.doneNote", { goal: line.title })}</p>
        </section>
      )}

      <section className="mt-9" aria-labelledby="line-tasks">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="line-tasks" className="text-lg font-bold">
            {t("lines.tasksOnThisLine")}
          </h2>
          <Button variant="secondary" size="sm" onClick={() => setSheet("scope")}>
            <Icon name="plus" size={16} /> {t("goal.addScope")}
          </Button>
        </div>
        {tasks.length === 0 ? (
          <p className="mt-3 text-paper-dim">{t("goal.isEmpty")}</p>
        ) : (
          <ol className="relative mt-4">
            {/* The line itself, from the first stop to the terminal. */}
            <span className="absolute bottom-7 left-[1.0625rem] top-7 w-1.5 rounded-full opacity-90" style={{ background: color }} aria-hidden />
            {tasks.map((task) => (
              <Stop key={task.id} task={task} color={color} today={today} arrives={planned.get(task.id)?.arrives ?? null} short={planned.get(task.id)?.short ?? 0} />
            ))}
            {line.targetDate && (
              <li className="relative flex min-h-14 items-center gap-3">
                <span className="flex w-10 shrink-0 justify-center" aria-hidden>
                  <span className="h-6 w-6 rounded-[5px] border-4 border-night-900 bg-paper" />
                </span>
                <span className="min-w-0 flex-1 truncate font-bold">{line.title}</span>
                <span className="shrink-0 text-sm text-mist">{fmt.shortDate(line.targetDate)}</span>
              </li>
            )}
          </ol>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setSheet("task")}>
            {t("lines.newTask")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSheet("attach")}>
            {t("lines.attachTasks")}
          </Button>
          <Button variant="ghost" size="sm" className="ml-auto text-mist" onClick={() => setSheet("delete")}>
            {t("lines.deleteLine")}
          </Button>
        </div>
      </section>

      <Sheet open={sheet === "scope"} onClose={() => setSheet(null)} title={t("goal.addScope")} note={line.title}>
        <AddScope
          onAdd={(items) => {
            addGoalScope(line.id, items);
            setSheet(null);
          }}
        />
      </Sheet>

      <Sheet open={sheet === "fix"} onClose={() => setSheet(null)} title={t("goal.fix")}>
        {conflict ? <ConflictNotice conflict={conflict} /> : <p className="text-paper-dim">{t("conflict.everythingFits")}</p>}
      </Sheet>

      <Sheet
        open={sheet === "edit"}
        onClose={() => setSheet(null)}
        title={t("lines.editLine")}
        note={line.title}
      >
        <LineForm
          initial={line}
          submitLabel={t("common.save")}
          onCancel={() => setSheet(null)}
          onSubmit={(v) => {
            saveLine({ ...v, id: line.id });
            setSheet(null);
          }}
        />
      </Sheet>

      <Sheet
        open={sheet === "attach"}
        onClose={() => setSheet(null)}
        title={t("lines.attachTasks")}
        note={line.title}
      >
        {unattached.length === 0 ? (
          <p className="text-sm text-mist">{t("lines.noAttach")}</p>
        ) : (
          <ul className="divide-y divide-rule-soft">
            {unattached.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-4 py-3"
              >
                <span className="min-w-0 truncate text-sm text-paper-dim">
                  {task.title}
                </span>
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => attachTask(task.id, line.id)}
                >
                  {t("lines.attach")}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {tasks.length > 0 && (
          <>
            <p className="eyebrow mt-8">{t("lines.onThisLine")}</p>
            <ul className="mt-2 divide-y divide-rule-soft">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <span className="min-w-0 truncate text-sm text-paper">
                    {task.title}
                  </span>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => attachTask(task.id, null)}
                  >
                    {t("lines.detach")}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Sheet>

      <Sheet
        open={sheet === "task"}
        onClose={() => setSheet(null)}
        title={t("lines.newTask")}
        note={line.title}
      >
        <TaskForm
          initial={draftFrom(undefined, {
            lineId: line.id,
            deadline: line.targetDate,
          })}
          lines={data.lines}
          submitLabel={t("lines.newTask")}
          onCancel={() => setSheet(null)}
          feel={false}
          onSubmit={(d) => {
            const task = createTask(d);
            setSheet(null);
            useFeelStep.getState().ask(task, feelPreset(data, d));
          }}
        />
      </Sheet>

      <Sheet
        open={sheet === "delete"}
        onClose={() => setSheet(null)}
        title={t("lines.deleteQuestion")}
        note={line.title}
      >
        <p className="text-sm text-mist">{t("lines.deleteInfo")}</p>
        <div className="mt-8 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setSheet(null)}>
            {t("lines.keepIt")}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              router.push("/lines");
              deleteLine(line.id);
            }}
          >
            {t("lines.deleteLine")}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

/** One stop on the line: tick it off here, or open it. */
function Stop({ task, color, today, arrives, short }: { task: Task; color: string; today: DateKey; arrives: DateKey | null; short: number }) {
  const { t, fmt } = useI18n();
  const done = task.status === "done";
  const partly = !done && !task.recurrence && task.remainingMinutes < task.estimatedMinutes;
  const note = done
    ? null
    : task.status === "inbox"
      ? t("tasks.needsEstimate")
      : [fmt.duration(partly ? task.remainingMinutes : task.estimatedMinutes), short > 0 ? t("goal.unplaced") : arrives ? t("goal.onDay", { day: fmt.relativeDay(today, arrives) }) : null].filter(Boolean).join(", ");
  return (
    <li className="relative flex min-h-14 items-center gap-3">
      <button
        type="button"
        disabled={task.status === "inbox" || !!task.recurrence}
        onClick={() => (done ? reopenTask(task.id) : completeTask(task.id))}
        aria-label={done ? t("tasks.reopen", { task: task.title }) : t("tasks.mark", { task: task.title })}
        className="group flex h-11 w-10 shrink-0 items-center justify-center"
      >
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full border-4 border-night-900 text-night-950 transition-transform duration-150 group-hover:scale-110"
          style={{ background: done ? color : "var(--color-paper)" }}
        >
          <Icon name="check" size={15} strokeWidth={3} className={done ? "" : "opacity-0 transition-opacity group-hover:opacity-40"} />
        </span>
      </button>
      <Link href={taskHref(task.id)} className="flex min-w-0 flex-1 flex-col py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <span className={`min-w-0 truncate ${done ? "text-mist line-through decoration-haze" : "text-paper"}`}>{task.title}</span>
        {note && <span className={`shrink-0 text-sm ${short > 0 ? "text-signal" : "text-mist"}`}>{note}</span>}
      </Link>
    </li>
  );
}

function AddScope({ onAdd }: { onAdd: (items: ReturnType<typeof parseScope>) => void }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [each, setEach] = useState(60);
  const items = useMemo(() => parseScope(text, each), [text, each]);
  return (
    <div>
      <ScopeField text={text} onText={setText} each={each} onEach={setEach} items={items} autoFocus />
      <Button variant="primary" size="lg" className="mt-6 w-full" disabled={items.length === 0} onClick={() => onAdd(items)}>
        {t("goal.addTasks", { n: items.length })}
      </Button>
    </div>
  );
}

function BackLink() {
  const { t } = useI18n();
  return (
    <Link
      href="/lines"
      className="-ml-1 inline-flex min-h-10 items-center gap-1 text-[0.9375rem] text-mist hover:text-paper"
    >
      <Icon name="back" size={16} /> {t("lines.back")}
    </Link>
  );
}
