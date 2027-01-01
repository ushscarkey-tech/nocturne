"use client";

import { useRef } from "react";
import { useScrollStep } from "@/lib/scroll";
import type { LandingCopy } from "./copy";

/** Seven pieces of work: the night each was planned for, and where it goes after Tuesday is missed. */
const WORK: { day: number; slot: number; to?: [number, number] }[] = [
  { day: 0, slot: 0 },
  { day: 0, slot: 1 },
  { day: 1, slot: 0, to: [2, 2] },
  { day: 1, slot: 1, to: [3, 1] },
  { day: 2, slot: 0 },
  { day: 2, slot: 1 },
  { day: 3, slot: 0 },
];

/** One missed night, seen on an ordinary planner and on this one. */
export function Difference({ c }: { c: LandingCopy }) {
  const ref = useRef<HTMLElement>(null);
  const step = useScrollStep(ref, 3);
  return (
    <section ref={ref} className="relative h-[330vh] bg-night-950">
      <div className="sticky top-0 mx-auto flex h-dvh max-w-[80rem] flex-col justify-center gap-7 px-6 pb-8 pt-20 sm:gap-12 sm:px-10">
        <div>
          <h2 className="whitespace-pre-line text-[clamp(2rem,5.4vw,4.25rem)] font-extralight leading-[1.16] tracking-[-0.02em] [word-break:keep-all]">{c.diffTitle}</h2>
          <p className="mt-4 text-[1.0625rem] text-paper-dim [word-break:keep-all]">{c.diffNote}</p>
        </div>
        <p className="relative h-7 text-[1.125rem] text-lamp">
          {c.diffSteps.map((s, i) => (
            <span key={i} className="absolute left-0 transition-[opacity,transform] duration-700" style={{ opacity: step === i ? 1 : 0, transform: `translateY(${step === i ? 0 : step > i ? -12 : 12}px)` }}>
              {s}
            </span>
          ))}
        </p>
        <div className="grid grid-cols-2 gap-5 sm:gap-16">
          <Week name={c.diffOther} end={c.diffOtherEnd} days={c.weekdays} exam={c.exam} step={step} />
          <Week ours name="Nocturne" end={c.diffOursEnd} days={c.weekdays} exam={c.exam} step={step} />
        </div>
      </div>
    </section>
  );
}

function Week({ name, end, days, exam, step, ours = false }: { name: string; end: string; days: readonly string[]; exam: string; step: number; ours?: boolean }) {
  return (
    <div>
      <p className={`whitespace-nowrap text-[1.0625rem] ${ours ? "text-paper" : "text-mist"}`}>{name}</p>
      <div className="relative mt-4 h-[min(26dvh,13rem)] border-b border-rule">
        {days.map((d, i) => (
          <span key={d} className={`absolute inset-y-0 w-1/5 transition-colors duration-1000 ${step >= 1 && i === 1 ? "bg-black/50" : ""}`} style={{ left: `${i * 20}%` }} />
        ))}
        {WORK.map((w, i) => {
          const missed = w.to && step >= 1;
          const moved = ours && w.to && step >= 2;
          const [x, y] = moved ? w.to! : [w.day, w.slot];
          const red = !ours && missed && step >= 2;
          return (
            <span
              key={i}
              className="absolute bottom-0 left-0 h-[29%] w-1/5 px-[3px] pb-[5px] transition-transform duration-[1400ms] ease-[var(--ease-glide)]"
              style={{ transform: `translate(${x * 100}%, ${-y * 100}%)`, transitionDelay: moved ? `${250 + (i % 2) * 260}ms` : "0ms" }}
            >
              <span
                className="block h-full rounded-[2px] transition-[background-color,box-shadow,opacity] duration-1000"
                style={{
                  background: red ? "var(--color-signal)" : ours ? "linear-gradient(#ffdf9f,#d99a4e 60%,#8a5a30)" : "#6f757c",
                  opacity: missed && step === 1 ? 0.2 : 1,
                  boxShadow: ours && !(missed && step === 1) ? "0 0 18px rgb(255 190 105 / .25)" : "none",
                }}
              />
            </span>
          );
        })}
        <span className="absolute inset-y-0 right-[10%] w-px bg-lamp" />
      </div>
      <div className="mt-2 grid grid-cols-5 text-center text-[0.9375rem] text-mist">
        {days.map((d, i) => (
          <span key={d} className={`flex justify-center whitespace-nowrap ${i === 4 ? "text-lamp" : ""}`}>
            {i === 4 ? exam : d}
          </span>
        ))}
      </div>
      <p className={`mt-4 min-h-12 text-[clamp(1.0625rem,2.4vw,1.5rem)] font-light transition-opacity duration-1000 [word-break:keep-all] ${step >= 2 ? "opacity-100 delay-700" : "opacity-0"} ${ours ? "text-lamp" : "text-signal"}`}>{end}</p>
    </div>
  );
}
