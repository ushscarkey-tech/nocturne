"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { arrivalForecast } from "@/core/arrival";
import { goalStatus } from "@/core/goal";
import { serviceDate } from "@/core/time";
import { DaysLeft, GoalTrack, GoalVerdict, lineTasks } from "@/components/lines/GoalTrack";
import { GoalForm } from "@/components/lines/GoalForm";
import { StationHeader } from "@/components/rail/StationHeader";
import { Button } from "@/components/ui/Button";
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

/** Every goal as a line of its own, and how far along it you are. */
function Goals() {
  const { t } = useI18n();
  const data = useData();
  const router = useRouter();
  const now = useNow(60_000);
  const today = serviceDate(now);
  const forecast = useForecast(data, now);
  const arrivals = arrivalForecast(forecast, data.tasks, today);
  const params = useSearchParams();
  const wanted = params.get("new") === "1";
  const [creating, setCreating] = useState(wanted);
  const [seen, setSeen] = useState(wanted);
  // The round + button on the tab bar comes here with ?new=1.
  if (wanted !== seen) {
    setSeen(wanted);
    if (wanted) setCreating(true);
  }
  const close = () => {
    setCreating(false);
    if (wanted) router.replace("/lines");
  };

  const goals = data.lines
    .map((line) => ({ line, tasks: lineTasks(line, data.tasks), status: goalStatus(line, data.tasks, arrivals, today) }))
    // What still needs doing first, by date; finished goals at the end.
    .sort((a, b) => Number(a.status.state === "done") - Number(b.status.state === "done") || (a.line.targetDate ?? "9999").localeCompare(b.line.targetDate ?? "9999"));

  return (
    <div>
      <StationHeader at={2} />

      {goals.length === 0 && (
        <div className="grid justify-items-center pt-[22vh]">
          <Button variant="primary" size="lg" onClick={() => setCreating(true)}>
            {t("rail.newGoal")}
          </Button>
        </div>
      )}

      <ul className="lg:grid lg:grid-cols-2 lg:gap-x-16">
        {goals.map(({ line, tasks, status }, i) => (
          <li key={line.id} className="animate-[deal_620ms_var(--ease-glide)_both] border-b border-rule-soft" style={{ animationDelay: `${i * 90}ms` }}>
            <Link href={lineHref(line.id)} className={`group block py-7 ${status.state === "done" ? "opacity-55" : ""}`}>
              <div className="flex items-baseline justify-between gap-5">
                <h2 className="min-w-0 break-words text-[1.375rem] font-light leading-snug transition-colors group-hover:text-lamp">{line.title}</h2>
                <DaysLeft status={status} className="text-[2rem]" />
              </div>
              <div className="mt-4">
                <GoalTrack tasks={tasks} status={status} color={lineColor(data.lines, line.id)!} />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-3 text-[0.9375rem] text-mist">
                <GoalVerdict status={status} />
                {status.tasksTotal > 0 && <span className="figure">{`${status.tasksDone}/${status.tasksTotal}`}</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <Sheet open={creating} onClose={close} title={t("lines.newLine")}>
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
