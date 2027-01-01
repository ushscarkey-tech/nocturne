"use client";

import type { CarriageId } from "@/core/types";
import { pressFeel } from "@/components/ui/Button";
import { useI18n, type MessageKey } from "@/i18n";

const CARS: { id: CarriageId; label: MessageKey; view: string }[] = [
  { id: "quiet", label: "journey.quietCar", view: "linear-gradient(180deg,#10131c 0 38%,#232a3a 60%,#5a4638 72%,#0d0e11 73%)" },
  { id: "rain", label: "journey.rainCar", view: "repeating-linear-gradient(101deg,transparent 0 7px,rgb(220 232 245 / .17) 7px 8px,transparent 8px 13px),linear-gradient(180deg,#1b232c,#3d4b58 62%,#101417 63%)" },
  { id: "tunnel", label: "journey.tunnelCar", view: "radial-gradient(44% 7% at 50% 36%,#ffd99a,rgb(255 176 92 / .32) 60%,transparent),linear-gradient(180deg,#090a0b,#15120e 40%,#070707)" },
  { id: "moon", label: "journey.moonCar", view: "radial-gradient(circle at 64% 27%,#f6ecd2 0 9%,rgb(214 220 240 / .2) 10%,transparent 34%),linear-gradient(180deg,#101728,#26314b 66%,#0a0d15 67%)" },
];

/** Which carriage to sit in, chosen by what is outside its window. */
export function CarriagePicker({ value, onChange }: { value: CarriageId; onChange: (c: CarriageId) => void }) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t("journey.sound")} className="grid grid-cols-4 gap-3">
      {CARS.map((c) => {
        const on = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              pressFeel("secondary");
              onChange(c.id);
            }}
            className="group flex flex-col items-center gap-2.5"
          >
            <span
              className={`block aspect-[3/4] w-full rounded-[14%/10.5%] transition-[opacity,box-shadow] duration-300 ${on ? "shadow-[0_0_0_1px_#0c0d0e,0_0_0_2px_#d8b988,0_0_26px_-4px_rgb(255_206_136/0.5)]" : "opacity-50 shadow-[0_0_0_1px_rgb(226_214_190/0.2)] group-hover:opacity-85"}`}
              style={{ background: c.view }}
              aria-hidden
            />
            <span className={`text-[0.875rem] leading-tight ${on ? "text-paper" : "text-mist"}`}>{t(c.label)}</span>
          </button>
        );
      })}
    </div>
  );
}
