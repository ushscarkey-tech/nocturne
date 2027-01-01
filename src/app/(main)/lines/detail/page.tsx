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
import { Back } from "@/components/rail/Back";
import { Punch } from "@/components/rail/Punch";
import { ConflictNotice } from "@/components/tonight/ConflictNotice";
import { Button } from "@/components/ui/Button";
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
        <Back href="/lines">{t("lines.back")}</Back>
        <p className="py-10 text-center text-mist">{t("lines.lineGone")}</p>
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
    <div className="mx-auto max-w-[44rem]">
      <Back href="/lines">{t("lines.back")}</Back>

      <header className="animate-[lit_900ms_var(--ease-glide)_both]">
        <div className="flex items-start justify-between gap-5">
          <h1 className="min-w-0 break-words font-display text-[2rem] leading-[1.2] lg:text-[2.5rem]">{line.title}</h1>
          <DaysLeft status={status} className="text-[2.5rem] lg:text-[3rem]" />
        </div>
        {line.targetDate && <p className="mt-1 text-mist">{fmt.longDate(line.targetDate)}</p>}
        {line.description && <p className="mt-4 whitespace-pre-line leading-relaxed text-paper-dim">{line.description}</p>}
      </header>

      {status.tasksTotal > 0 && (
        <div className="mt-7">
          <GoalTrack tasks={tasks} status={status} color={color} />
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
            <GoalVerdict status={status} />
            <span className="text-mist">
              <span className="figure">{`${status.tasksDone}/${status.tasksTotal}`}</span>
              {status.left > 0 && status.perDay > 0 && ` · ${t("goal.perDay", { min: status.perDay })}`}
            </span>
          </div>
          {status.unestimated > 0 && <p className="mt-1 text-lamp">{t("goal.noEstimate", { n: status.unestimated })}</p>}
          {status.state === "short" && conflict && (
            <Button variant="secondary" className="mt-4" onClick={() => setSheet("fix")}>
              {t("goal.fix")}
            </Button>
          )}
        </div>
      )}

      {tasks.length > 0 && (
        <ol className="relative mt-8" aria-label={t("lines.tasksOnThisLine")}>
          <span className="absolute bottom-8 left-[23.5px] top-8 w-px origin-top animate-[grow-down_1100ms_var(--ease-glide)_both] opacity-60" style={{ background: color }} aria-hidden />
          {tasks.map((task, i) => (
            <Stop key={task.id} n={i} color={color} task={task} today={today} arrives={planned.get(task.id)?.arrives ?? null} short={planned.get(task.id)?.short ?? 0} />
          ))}
          <li className="relative flex min-h-16 items-center gap-1.5">
            <span className="grid w-12 shrink-0 place-items-center" aria-hidden>
              <span className="h-px w-5" style={{ background: color }} />
            </span>
            <span className="min-w-0 flex-1 truncate text-mist">{line.title}</span>
            {line.targetDate && <span className="shrink-0 text-mist">{fmt.shortDate(line.targetDate)}</span>}
          </li>
        </ol>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Button variant="primary" onClick={() => setSheet("scope")}>
          {t("goal.addScope")}
        </Button>
        <Button variant="ghost" size="sm" className="!px-0" onClick={() => setSheet("task")}>
          {t("lines.newTask")}
        </Button>
        <Button variant="ghost" size="sm" className="!px-0" onClick={() => setSheet("attach")}>
          {t("lines.attachTasks")}
        </Button>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" className="!px-0" onClick={() => setSheet("edit")}>
          {t("common.edit")}
        </Button>
        <Button variant="ghost" size="sm" className="!px-0 !text-signal" onClick={() => setSheet("delete")}>
          {t("lines.deleteLine")}
        </Button>
      </div>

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
          <p className="text-mist">{t("lines.noAttach")}</p>
        ) : (
          <ul className="divide-y divide-rule-soft">
            {unattached.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-4 py-3"
              >
                <span className="min-w-0 truncate ">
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
            <p className="mt-8  text-mist">{t("lines.onThisLine")}</p>
            <ul className="mt-2 divide-y divide-rule-soft">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <span className="min-w-0 truncate ">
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
        <p>{t("lines.deleteInfo")}</p>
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

/** One stop on the line: mark it here, or open it. */
function Stop({ task, today, arrives, short, n, color }: { task: Task; today: DateKey; arrives: DateKey | null; short: number; n: number; color: string }) {
  const { t, fmt } = useI18n();
  const done = task.status === "done";
  const left = !task.recurrence && task.remainingMinutes < task.estimatedMinutes ? task.remainingMinutes : task.estimatedMinutes;
  const locked = task.status === "inbox" || !!task.recurrence;
  return (
    <li className="relative flex min-h-16 animate-[deal_520ms_var(--ease-glide)_both] items-center gap-1.5" style={{ animationDelay: `${Math.min(n, 12) * 45 + 150}ms` }}>
      <span className="relative grid size-12 shrink-0 place-items-center">
        <span className="absolute size-[22px] rounded-full bg-night-900" aria-hidden />
        {locked ? <span className="relative size-2.5 rounded-full border" style={{ borderColor: color }} /> : <Punch done={done} color={color} onPunch={() => (done ? reopenTask(task.id) : completeTask(task.id))} label={done ? t("tasks.reopen", { task: task.title }) : t("tasks.mark", { task: task.title })} />}
      </span>
      <Link href={taskHref(task.id)} className={`flex min-h-14 min-w-0 flex-1 items-center justify-between gap-4 ${done ? "text-haze" : "hover:text-lamp"}`}>
        <span className="min-w-0">
          <span className={`block truncate text-[1.125rem] leading-snug ${done ? "line-through decoration-1" : ""}`}>{task.title}</span>
          {!done && (short > 0 || arrives || task.status === "inbox") && (
            <span className={`block truncate text-[0.9375rem] leading-snug ${short > 0 || task.status === "inbox" ? "text-signal" : "text-mist"}`}>
              {task.status === "inbox" ? t("tasks.needsEstimate") : short > 0 ? t("goal.unplaced") : fmt.relativeDay(today, arrives!)}
            </span>
          )}
        </span>
        {!done && left > 0 && <span className="figure shrink-0 text-[1.25rem]">{`${Math.floor(left / 60)}:${String(Math.round(left) % 60).padStart(2, "0")}`}</span>}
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

