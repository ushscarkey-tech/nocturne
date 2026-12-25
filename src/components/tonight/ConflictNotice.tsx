"use client";

import Link from "next/link";
import { useState } from "react";
import type { Conflict } from "@/core/allocate";
import { addDays, serviceDate } from "@/core/time";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useNow } from "@/lib/hooks";
import { taskHref } from "@/lib/paths";
import { useConflict } from "@/lib/use-planner";
import { updateTask } from "@/state/actions";
import { RescuePlan } from "./RescuePlan";
import { useData } from "@/state/store";
import { useI18n } from "@/i18n";

/** "Route conflict": not enough Service Time before a deadline. Never hidden, never blaming. */
export function ConflictNotice({
  conflict,
}: {
  conflict: Conflict;
}) {
  const { t, fmt } = useI18n();
  const [open, setOpen] = useState(false);
  const data = useData();
  const now = useNow(60_000);
  return (
    <>
      <RescuePlan data={data} now={now} />
      <section
        aria-labelledby="conflict-title"
        className="mt-7"
      >
        <p id="conflict-title" className="text-lg font-bold text-signal">
          {t("conflict.routeConflict")}
        </p>
        <p className="mt-2 max-w-md text-[0.9375rem] leading-relaxed text-paper-dim">
          {t("conflict.notEnoughTime", {
            date: fmt.shortDate(conflict.deadline),
          })}
        </p>
        <ConflictFigures conflict={conflict} />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            {t("conflict.orYourself")}
          </Button>
          <ButtonLink href="/service" variant="ghost" size="sm">
            {t("conflict.addStudyTime")}
          </ButtonLink>
        </div>
        <ResolveSheet open={open} onClose={() => setOpen(false)} />
      </section>
    </>
  );
}

function ConflictFigures({ conflict }: { conflict: Conflict }) {
  const { t, fmt } = useI18n();
  return (
    <dl className="mt-4 grid max-w-sm grid-cols-3 gap-4 tabular">
      <div>
        <dt className="eyebrow text-sm">{t("conflict.required")}</dt>
        <dd className="mt-1 text-paper">
          {fmt.duration(conflict.requiredMinutes)}
        </dd>
      </div>
      <div>
        <dt className="eyebrow text-sm">{t("conflict.available")}</dt>
        <dd className="mt-1 text-paper">
          {fmt.duration(conflict.availableMinutes)}
        </dd>
      </div>
      <div>
        <dt className="eyebrow text-sm">{t("conflict.shortfall")}</dt>
        <dd className="mt-1 text-signal">
          {fmt.duration(conflict.shortfallMinutes)}
        </dd>
      </div>
    </dl>
  );
}

/**
 * Live resolver: every change re-plans immediately and the figures update,
 * so the traveller can see when the route clears.
 */
function ResolveSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t, fmt } = useI18n();
  const data = useData();
  const now = useNow(60_000);
  const { conflict } = useConflict(data, now);
  const today = serviceDate(now);
  const involved = conflict
    ? data.tasks
        .filter((t) => conflict.taskIds.includes(t.id))
        .sort(
          (a, b) =>
            a.importance - b.importance ||
            (b.deadline ?? "").localeCompare(a.deadline ?? ""),
        )
    : [];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={conflict ? t("conflict.resolveTitle") : t("conflict.clearTitle")}
      note={t("conflict.eyebrow")}
    >
      {conflict ? (
        <>
          <RescuePlan data={data} now={now} />
          <div className="mt-6" />
          <ConflictFigures conflict={conflict} />
          <p className="mt-6 text-[0.9375rem] leading-relaxed text-mist">
            {t("conflict.resolutionNote")}
          </p>
          <ul className="mt-4 divide-y divide-rule-soft">
            {involved.map((task) => (
              <li key={task.id} className="py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <Link
                    href={taskHref(task.id)}
                    className="min-w-0 truncate text-paper hover:underline"
                  >
                    {task.title}
                  </Link>
                  <span className="shrink-0 tabular text-sm text-mist">
                    {task.deadline
                      ? fmt.relativeDay(today, task.deadline)
                      : t("common.someday")}{" "}
                    · {fmt.duration(task.remainingMinutes)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {task.deadline && (
                    <Button
                      variant="quiet"
                      size="sm"
                      onClick={() =>
                        updateTask(task.id, {
                          deadline: addDays(
                            task.deadline! < today ? today : task.deadline!,
                            2,
                          ),
                        })
                      }
                    >
                      {t("conflict.deadlinePlus")}
                    </Button>
                  )}
                  {task.remainingMinutes > 30 && (
                    <Button
                      variant="quiet"
                      size="sm"
                      onClick={() =>
                        updateTask(task.id, {
                          estimatedMinutes: task.estimatedMinutes - 30,
                          remainingMinutes: task.remainingMinutes - 30,
                        })
                      }
                    >
                      {t("conflict.reduceBy30m")}
                    </Button>
                  )}
                  {task.importance <= 3 && (
                    <Button
                      variant="quiet"
                      size="sm"
                      onClick={() => updateTask(task.id, { deadline: null })}
                    >
                      {t("conflict.delayToSomeday")}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex justify-between gap-3">
            <ButtonLink href="/service" variant="secondary" size="sm">
              {t("conflict.addStudyTime")}
            </ButtonLink>
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t("conflict.done")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-[0.9375rem] leading-relaxed text-mist">
            {t("conflict.everythingFits")}
          </p>
          <div className="mt-8 flex justify-end">
            <Button variant="primary" onClick={onClose}>
              {t("conflict.done")}
            </Button>
          </div>
        </>
      )}
    </Sheet>
  );
}
