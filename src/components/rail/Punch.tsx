"use client";

import { sfx } from "@/audio/sfx";
import { haptic } from "@/lib/haptics";

/** The conductor's mark: a fine ring in the goal's colour, filled when it's done. */
export function Punch({ done, onPunch, label, color = "var(--color-lamp)" }: { done: boolean; onPunch: () => void; label: string; color?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={done}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        haptic("settle");
        sfx.play("clunk", { volume: 0.5 });
        onPunch();
      }}
      className="group grid size-12 shrink-0 place-items-center"
    >
      <span className="relative grid size-[22px] place-items-center rounded-full border transition-shadow duration-300 group-hover:shadow-[0_0_0_4px_rgb(255_240_214/0.07)]" style={{ borderColor: color }}>
        <span className={`size-[14px] rounded-full transition-transform duration-300 ease-[var(--ease-glide)] ${done ? "scale-100" : "scale-0 group-active:scale-75"}`} style={{ background: color }} />
      </span>
    </button>
  );
}
