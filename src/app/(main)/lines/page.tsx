"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { arrivalForecast } from "@/core/arrival";
import { goalStatus } from "@/core/goal";
import { serviceDate } from "@/core/time";
import { DaysLeft, GoalTrack, GoalVerdict, lineTasks } from "@/components/lines/GoalTrack";
import { GoalForm } from "@/components/lines/GoalForm";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useI18n } from "@/i18n";
import { useNow } from "@/lib/hooks";
import { lineColor } from "@/lib/lines";
import { lineHref } from "@/lib/paths";
import { useForecast } from "@/lib/use-planner";
import { useData } from "@/state/store";

export default function GoalsPage() {
  return (
    <Suspense>
      <Goals />
    </Suspense>
  );
}

function Goals() {
  const { t } = useI18n();
  const data = useData();
  const router = useRouter();
  const now = useNow(60_000);
  const today = serviceDate(now);
  const forecast = useForecast(data, now);
  const arrivals = arrivalForecast(forecast, data.tasks, today);
  const [creating, setCreating] = useState(useSearchParams().get("new") === "1");

  const goals = data.lines
    .map((line) => ({ line, tasks: lineTasks(line, data.tasks), status: goalStatus(line, data.tasks, arrivals, today) }))
    // What still needs doing first, by date; finished goals at the end.
    .sort((a, b) => Number(a.status.state === "done") - Number(b.status.state === "done") || (a.line.targetDate ?? "9999").localeCompare(b.line.targetDate ?? "9999"));

  return (
    <div className="max-w-3xl">
      <header className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">{t("lines.title")}</h1>
        <Button variant={goals.length ? "secondary" : "primary"} onClick={() => setCreating(true)}>
          <Icon name="plus" size={18} /> {t("lines.newLine")}
        </Button>
      </header>

      {goals.length === 0 && <p className="mt-8 max-w-md leading-relaxed text-paper-dim">{t("lines.noLines")}</p>}

      <ul className="mt-6 divide-y divide-rule-soft">
        {goals.map(({ line, tasks, status }) => (
          <li key={line.id}>
            <Link href={lineHref(line.id)} className="group -mx-3 block rounded-lg px-3 py-6 transition-colors hover:bg-night-850">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className={`min-w-0 text-xl font-bold leading-snug ${status.state === "done" ? "text-mist" : "text-paper"}`}>{line.title}</h2>
                <DaysLeft status={status} className="text-xl font-bold" />
              </div>
              <div className="mt-4">
                <GoalTrack tasks={tasks} status={status} color={lineColor(data.lines, line.id)!} />
              </div>
              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[0.9375rem]">
                <GoalVerdict status={status} />
                {status.tasksTotal > 0 && <span className="text-mist">{t("goal.progress", { done: status.tasksDone, total: status.tasksTotal })}</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <Sheet open={creating} onClose={() => setCreating(false)} title={t("lines.newLine")}>
        <GoalForm
          onDone={(line) => {
            setCreating(false);
            router.push(lineHref(line.id));
          }}
        />
      </Sheet>
    </div>
  );
}
