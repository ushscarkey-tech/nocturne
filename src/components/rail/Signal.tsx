"use client";

import type { FocusLevel } from "@/core/types";
import { useI18n } from "@/i18n";
import { pressFeel } from "@/components/ui/Button";

const LEVELS: { value: FocusLevel; label: "common.low" | "common.steady" | "common.sharp"; glow: number }[] = [
  { value: "low", label: "common.low", glow: 0.35 },
  { value: "steady", label: "common.steady", glow: 0.65 },
  { value: "sharp", label: "common.sharp", glow: 1 },
];

/** How you are tonight: the reading light, at one of three strengths. */
export function SignalHead({ value, onChange, label }: { value: FocusLevel | null; onChange: (v: FocusLevel) => void; label: string; size?: "sm" | "md" | "lg" }) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex">
      {LEVELS.map((l) => {
        const on = value === l.value;
        return (
          <button
            key={l.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              pressFeel("quiet");
              onChange(l.value);
            }}
            className={`relative grid min-h-11 min-w-14 place-items-center px-2.5 pb-1 text-[0.9375rem] transition-colors duration-300 ${on ? "text-paper" : "text-mist hover:text-paper-dim"}`}
          >
            {t(l.label)}
            <span
              className="absolute inset-x-2.5 bottom-1.5 h-px transition-[background-color,box-shadow] duration-500"
              style={on ? { background: "#ffe2b0", boxShadow: `0 0 ${10 + l.glow * 10}px ${l.glow * 2.5}px rgba(255,206,136,${0.25 + l.glow * 0.45})` } : { background: "var(--color-rule-soft)" }}
              aria-hidden
            />
          </button>
        );
      })}
    </div>
  );
}
