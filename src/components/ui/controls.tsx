"use client";

import { useId, type ReactNode } from "react";
import type { FocusLevel, Level } from "@/core/types";
import { useI18n, type MessageKey } from "@/i18n";
import { Flap } from "@/components/rail/Flap";
import { SignalHead } from "@/components/rail/Signal";
import { pressFeel } from "./Button";

/** Tonight's condition, on the signal. */
export function FocusPicker({ value, onChange, label }: { value: FocusLevel | null; onChange: (v: FocusLevel) => void; size?: "md" | "lg"; label: string }) {
  return <SignalHead value={value} onChange={onChange} label={label} />;
}

/** One of a few. */
export function Chip({ active, onClick, children, className = "" }: { active: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        pressFeel("quiet");
        onClick();
      }}
      className={`min-h-11 whitespace-nowrap rounded-[3px] border px-3.5 text-[0.9375rem] transition-colors duration-200 ${active ? "border-lamp text-paper" : "border-rule-soft text-mist hover:text-paper"} ${className}`}
    >
      {children}
    </button>
  );
}

/** How much you want to do it: from "avoiding" to "drawn to it". Stored as 1–5. */
export function InterestSlider({ value, onChange }: { value: Level; onChange: (v: Level) => void }) {
  const { t } = useI18n();
  return <RailSlider label={t("common.interestQuestion")} value={value} onChange={onChange} low={t("common.interestLow")} high={t("common.interestHigh")} word={t(`common.interest.${value}` as MessageKey)} />;
}

/** A five-stop length of line (difficulty, importance). */
export function LevelPicker({ label, value, onChange, low, high }: { label: string; value: Level; onChange: (v: Level) => void; low: string; high: string }) {
  return <RailSlider label={label} value={value} onChange={onChange} low={low} high={high} />;
}

function RailSlider({ label, value, onChange, low, high, word }: { label: string; value: Level; onChange: (v: Level) => void; low: string; high: string; word?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-base text-paper">
        {label}
      </label>
      <input id={id} type="range" min={1} max={5} step={1} value={value} onChange={(e) => onChange(Number(e.target.value) as Level)} aria-valuetext={word ?? `${value}/5`} className="rail mt-1" />
      <div className="-mt-1.5 flex justify-between text-[0.875rem] text-mist">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-[0.9375rem] text-mist">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[0.875rem] text-mist">{hint}</span>}
    </label>
  );
}

/** On or off, with its lamp. */
export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        pressFeel("primary");
        onChange(!checked);
      }}
      className="group flex min-h-14 w-full items-center justify-between gap-4 text-left"
    >
      <span>
        <span className="block text-base text-paper">{label}</span>
        {description && <span className="block text-[0.875rem] text-mist">{description}</span>}
      </span>
      <Lever on={checked} />
    </button>
  );
}

export function Lever({ on }: { on: boolean }) {
  return (
    <span className={`relative h-[26px] w-[46px] shrink-0 rounded-full border transition-colors duration-300 ${on ? "border-lamp bg-lamp/25" : "border-rule"}`} aria-hidden>
      <span
        className={`absolute top-1/2 size-[18px] -translate-y-1/2 rounded-full transition-[left,background-color,box-shadow] duration-300 ease-[var(--ease-glide)] ${on ? "left-[23px] bg-[#ffe9c2] shadow-[0_0_14px_1px_rgb(255_210_140/0.6)]" : "left-[3px] bg-haze"}`}
      />
    </span>
  );
}

/** A duration, stepped up and down. */
export function MinutesInput({ value, onChange, step = 15, min = 0, max = 24 * 60, label }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; label: string }) {
  const { t, fmt } = useI18n();
  const key = (d: 1 | -1) => (
    <button
      type="button"
      onClick={() => {
        pressFeel("secondary");
        onChange(Math.min(max, Math.max(min, value + d * step)));
      }}
      disabled={d < 0 ? value <= min : value >= max}
      className="grid size-11 shrink-0 place-items-center rounded-full border border-rule text-paper transition-colors hover:border-lamp disabled:opacity-30"
      aria-label={t(d < 0 ? "common.decrease" : "common.increase", { label })}
    >
      <svg viewBox="0 0 16 16" width="16" aria-hidden><path d={d < 0 ? "M2.5 8h11" : "M2.5 8h11M8 2.5v11"} stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
    </button>
  );
  const h = Math.floor(value / 60);
  return (
    <div className="inline-flex items-center gap-3" role="group" aria-label={label}>
      {key(-1)}
      <output aria-live="polite" className="min-w-[4.5rem] text-center text-[1.875rem] leading-none">
        <Flap text={`${h}:${String(value % 60).padStart(2, "0")}`} label={fmt.duration(value)} />
      </output>
      {key(1)}
    </div>
  );
}
