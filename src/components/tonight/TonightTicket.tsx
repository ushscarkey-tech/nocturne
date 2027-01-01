"use client";

import { useState } from "react";
import type { Line, StudySession, Task } from "@/core/types";
import { sfx } from "@/audio/sfx";
import { haptic } from "@/lib/haptics";
import { lineColor } from "@/lib/lines";

/**
 * Tonight's ticket, lying on the table under the window. The body opens the
 * route; the stub is the way on board, and is torn off.
 */
export function TonightTicket({
  from,
  to,
  departs,
  arrives,
  stations,
  tasks,
  lines,
  action,
  onOpen,
  onDepart,
}: {
  from: string;
  to: string;
  departs: string;
  arrives: string;
  stations: StudySession[];
  tasks: Task[];
  lines: Line[];
  action: string;
  onOpen: () => void;
  onDepart: () => void;
}) {
  const [torn, setTorn] = useState(false);
  const total = stations.reduce((a, s) => a + Math.max(1, s.plannedMinutes), 0);
  const lineOf = (s: StudySession) => lineColor(lines, tasks.find((x) => x.id === s.taskId)?.lineId ?? null) ?? "#6d6254";

  return (
    <div className="relative flex animate-[deal_700ms_var(--ease-glide)_260ms_both] text-ink drop-shadow-[0_22px_22px_rgba(0,0,0,0.7)]">
      <button
        type="button"
        onClick={onOpen}
        className="stock relative min-w-0 flex-1 rounded-l-[3px] px-5 pb-4 pt-4 text-left"
        aria-label={`${from} ${departs} → ${to} ${arrives}`}
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="figure text-[2.25rem] leading-none tracking-[-0.02em]">{departs}</span>
          <span className="figure text-[2.25rem] leading-none tracking-[-0.02em]">{arrives}</span>
        </span>
        {/* the legs, each in its goal's colour, as long as it takes */}
        <span className="mt-3.5 flex h-[3px] origin-left animate-[rule-in_1100ms_var(--ease-glide)_650ms_both] gap-[3px]" aria-hidden>
          {stations.map((s) => (
            <span key={s.id} style={{ width: `${(Math.max(1, s.plannedMinutes) / total) * 100}%`, background: `color-mix(in oklab, ${lineOf(s)} 78%, #1d1a16)`, opacity: s.status === "done" || s.status === "partial" ? 0.3 : 1 }} />
          ))}
        </span>
        <span className="mt-3 flex justify-between gap-3 text-[0.9375rem] leading-none text-ink/75">
          <span className="truncate">{from}</span>
          <span className="truncate text-right">{to}</span>
        </span>
      </button>
      <button
        type="button"
        data-depart
        onClick={() => {
          if (torn) return;
          setTorn(true);
          haptic("door");
          sfx.play("clunk", { volume: 0.8 });
          setTimeout(() => sfx.play("paper", { volume: 0.8 }), 260);
          onDepart();
        }}
        className={`stock group relative grid w-[6.25rem] shrink-0 place-items-center rounded-r-[3px] text-[1.1875rem] font-medium ${torn ? "origin-bottom-left animate-[tear_900ms_cubic-bezier(.5,0,.6,1)_240ms_forwards]" : ""}`}
      >
        {/* the perforation, and the half-moons at either end of it */}
        <span className="perf-y absolute inset-y-2.5 left-0 text-ink/55" aria-hidden />
        <span className="transition-transform duration-300 group-hover:translate-x-0.5 group-active:scale-95">{action}</span>
      </button>
    </div>
  );
}
