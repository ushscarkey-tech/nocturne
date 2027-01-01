"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { awaitingConfirmation } from "@/core/journey";
import { diffDays } from "@/core/time";
import type { Locale, Task } from "@/core/types";
import { sfx } from "@/audio/sfx";
import { Punch } from "@/components/rail/Punch";
import { Icon } from "@/components/ui/Icon";
import { haptic } from "@/lib/haptics";
import { lineColor } from "@/lib/lines";
import { taskHref } from "@/lib/paths";
import { completeTask, deleteTask, reopenTask } from "@/state/actions";
import { useStore } from "@/state/store";
import { makeFormatters, translate, useI18n } from "@/i18n";

export function taskMeta(task: Task, today: string, locale: Locale): string {
  const fmt = makeFormatters(locale);
  if (task.recurrence) return translate(locale, task.recurrence.freq === "daily" ? "tasks.daily" : "tasks.weekly");
  const parts: string[] = [];
  if (task.status === "done") parts.push(translate(locale, "tasks.completed"));
  else if (awaitingConfirmation(task)) parts.push(translate(locale, "tasks.planned"));
  if (task.deadline && task.status !== "done") parts.push(fmt.relativeDay(today, task.deadline));
  return parts.join(" · ");
}

const SWIPE = 84;

/**
 * One departure on the board: the ring in its goal's colour, its name, and
 * the time it still takes. Tap the ring when it's done; on a phone, slide
 * the row right for the same, or left to delete it.
 */
export function TaskRow({ task, today, index = 0 }: { task: Task; today: string; tonightMinutes?: number; index?: number }) {
  const { t, fmt, locale } = useI18n();
  const lines = useStore((s) => s.data?.lines);
  const [leaving, setLeaving] = useState<null | "done" | "gone">(null);
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; on: boolean | null } | null>(null);
  const swiped = useRef(false);

  const done = task.status === "done";
  const canPunch = task.status === "active" && !task.recurrence;
  const color = lineColor(lines ?? [], task.lineId) ?? "#a39b8c";
  const goal = lines?.find((l) => l.id === task.lineId);
  const days = task.deadline && !task.recurrence && !done ? diffDays(today, task.deadline) : null;
  const minutes = task.recurrence || done ? task.estimatedMinutes : Math.round(task.remainingMinutes);
  const steps = task.steps ?? [];
  const near = days !== null && days <= 3;

  const sub = [goal?.title, near ? null : taskMeta(task, today, locale)].filter(Boolean).join(" · ");

  function punch() {
    if (done) return reopenTask(task.id);
    setLeaving("done");
    setTimeout(() => completeTask(task.id), 760);
  }
  function remove() {
    setLeaving("gone");
    haptic("press");
    sfx.play("paper", { volume: 0.5 });
    setTimeout(() => deleteTask(task.id), 300);
  }

  const swipe = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" || leaving) return;
      start.current = { x: e.clientX, y: e.clientY, on: null };
      swiped.current = false;
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = start.current;
      if (!s) return;
      const x = e.clientX - s.x;
      const y = e.clientY - s.y;
      if (s.on === null && Math.hypot(x, y) > 9) {
        s.on = Math.abs(x) > Math.abs(y) * 1.4;
        if (s.on) {
          e.currentTarget.setPointerCapture(e.pointerId);
          swiped.current = true;
        }
      }
      if (!s.on) return;
      const limit = (x > 0 && !canPunch) || done ? 0.25 : 1;
      setDx(Math.max(-140, Math.min(140, x * limit)));
    },
    onPointerUp: () => {
      const on = start.current?.on;
      start.current = null;
      setDx(0);
      if (!on) return;
      if (dx > SWIPE && canPunch) {
        sfx.play("clunk", { volume: 0.5 });
        haptic("settle");
        punch();
      } else if (dx < -SWIPE && !done) remove();
    },
    onPointerCancel: () => {
      start.current = null;
      setDx(0);
    },
  };

  return (
    <li className="relative animate-[deal_520ms_var(--ease-glide)_both] overflow-hidden border-b border-rule-soft" style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}>
      {dx !== 0 && (
        <span className={`absolute inset-y-0 flex items-center text-[0.9375rem] ${dx > 0 ? "left-3 text-lamp" : "right-3 text-signal"}`} style={{ opacity: Math.min(1, Math.abs(dx) / SWIPE) }} aria-hidden>
          {dx > 0 ? t("common.done") : t("common.delete")}
        </span>
      )}
      <div
        {...swipe}
        className={`flex touch-pan-y items-center transition-[opacity,transform] duration-300 ${
          leaving === "done" ? "animate-[depart_760ms_cubic-bezier(.5,0,.8,.4)_both]" : leaving === "gone" ? "-translate-x-10 opacity-0" : done ? "opacity-55" : ""
        }`}
        style={dx ? { transform: `translateX(${dx}px)`, transition: "none" } : undefined}
      >
        {canPunch || done ? (
          <Punch done={done || leaving === "done"} onPunch={punch} color={color} label={done ? t("tasks.reopen", { task: task.title }) : t("tasks.mark", { task: task.title })} />
        ) : (
          <span className="grid size-12 shrink-0 place-items-center" style={{ color }} aria-hidden>
            {task.recurrence ? (
              <svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.500 12a7.500 7.500 0 0 1 13-5.100L19.500 9M19.500 12a7.500 7.500 0 0 1-13 5.100L4.500 15M19.500 4.500V9H15M4.500 19.500V15H9" />
              </svg>
            ) : (
              <Icon name="clock" size={22} />
            )}
          </span>
        )}
        <Link href={taskHref(task.id)} draggable={false} onClick={(e) => swiped.current && e.preventDefault()} className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-4 py-3 pl-1.5">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[1.125rem] leading-snug">
              <span className={done || leaving === "done" ? "bg-[linear-gradient(currentColor,currentColor)] bg-[length:100%_1px] bg-[0_54%] bg-no-repeat animate-[strike_380ms_ease-out_both]" : ""}>{task.title}</span>
            </span>
            <span className="mt-0.5 flex items-baseline gap-2 text-[0.9375rem] leading-snug text-mist">
              {sub && <span className={`truncate ${awaitingConfirmation(task) ? "text-lamp" : ""}`}>{sub}</span>}
              {near && <span className={`shrink-0 whitespace-nowrap ${days! < 0 ? "text-signal" : "text-lamp"}`}>{fmt.relativeDay(today, task.deadline!)}</span>}
              {steps.length > 0 && <span className="figure shrink-0">{`${steps.filter((s) => s.done).length}/${steps.length}`}</span>}
            </span>
          </span>
          <span className="figure shrink-0 text-right text-[1.375rem] leading-none" aria-label={minutes ? fmt.duration(minutes) : t("common.none")}>
            {minutes ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}` : <span className="text-haze">–</span>}
          </span>
        </Link>
      </div>
    </li>
  );
}
