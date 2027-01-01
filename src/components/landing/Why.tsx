"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useScrollStep } from "@/lib/scroll";
import type { LandingCopy } from "./copy";

const BEATS = 5;

/** Why this exists: planners left unopened, told in five pictures on one stage. */
export function Why({ c }: { c: LandingCopy }) {
  const ref = useRef<HTMLElement>(null);
  const step = useScrollStep(ref, BEATS);
  return (
    <section ref={ref} className="relative h-[560vh] bg-night-950">
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden">
        <div className="relative min-h-0 flex-1" aria-hidden>
          <Beat on={step === 0} gone={step > 0}>
            <Apps c={c} on={step === 0} />
          </Beat>
          <Beat on={step === 1} gone={step > 1}>
            <Form c={c} on={step === 1} />
          </Beat>
          <Beat on={step === 2} gone={step > 2}>
            <FirstNight c={c} on={step === 2} />
          </Beat>
          <Beat on={step === 3} gone={step > 3}>
            <Overdue c={c} on={step === 3} />
          </Beat>
          <Beat on={step === 4} gone={false}>
            <span className={`block h-[3px] rounded-full bg-[#ffe9c2] shadow-[0_0_60px_14px_rgb(255_196_110/0.5),0_0_200px_80px_rgb(255_176_80/0.14)] transition-[width] duration-[2200ms] ease-[var(--ease-glide)] ${step === 4 ? "w-40 sm:w-72" : "w-0"}`} />
          </Beat>
        </div>
        <div className="relative mx-auto h-[30dvh] w-full max-w-[80rem] shrink-0 px-6 sm:px-10">
          {c.why.map((line, i) => (
            <p
              key={i}
              className="absolute inset-x-6 top-0 whitespace-pre-line text-center text-[clamp(1.75rem,4.4vw,3.5rem)] font-extralight leading-[1.3] tracking-[-0.02em] transition-[opacity,transform,filter] duration-[800ms] ease-[var(--ease-glide)] [word-break:keep-all] sm:inset-x-10"
              style={{ opacity: step === i ? 1 : 0, filter: step === i ? "none" : "blur(6px)", transform: `translateY(${step === i ? 0 : step > i ? -28 : 28}px)` }}
            >
              {line}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

/** One picture: comes up from below, leaves upward. */
function Beat({ on, gone, children }: { on: boolean; gone: boolean; children: React.ReactNode }) {
  return (
    <div
      className="absolute inset-0 grid place-items-center px-6 pt-20 transition-[opacity,transform] duration-[900ms] ease-[var(--ease-glide)]"
      style={{ opacity: on ? 1 : 0, transform: on ? "none" : gone ? "translateY(-7%) scale(.96)" : "translateY(9%) scale(.97)" }}
    >
      {children}
    </div>
  );
}

/** A number running up to its value while it is on. */
function Count({ to, on, ms = 2400, template = "{n}" }: { to: number; on: boolean; ms?: number; template?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) {
      const id = setTimeout(() => setN(0), 900);
      return () => clearTimeout(id);
    }
    const t0 = performance.now() + 350;
    let raf = requestAnimationFrame(function tick(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [on, to, ms]);
  return <>{template.replace("{n}", String(n))}</>;
}

const MARKS = [
  <path key="0" d="M8 13l4 4 8-9M8 23h16" />,
  <path key="1" d="M9 10h14M9 16h14M9 22h9" />,
  <path key="2" d="M8 9h16v15H8zM8 14h16M13 6v5M19 6v5" />,
];
const TINTS = ["#6d8fc7", "#c77a6d", "#7fae7a"];

function Apps({ c, on }: { c: LandingCopy; on: boolean }) {
  return (
    <div className="flex gap-7 sm:gap-16">
      {c.apps.map((name, i) => (
        <div key={name} className="w-20 text-center transition-[opacity,filter] duration-[2400ms] sm:w-36" style={{ opacity: on ? 0.55 + i * 0.07 : 1, filter: on ? "saturate(.25)" : "none", transitionDelay: on ? `${500 + i * 350}ms` : "0ms" }}>
          <svg viewBox="0 0 32 32" className="w-full">
            <rect width="32" height="32" rx="8" fill={TINTS[i]} />
            <g fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {MARKS[i]}
            </g>
          </svg>
          <p className="mt-3 text-paper">{name}</p>
          <p className="mt-1 whitespace-nowrap text-[0.9375rem] tabular-nums text-mist">
            <Count to={[214, 198, 171][i]} on={on} template={c.unopened} />
          </p>
        </div>
      ))}
    </div>
  );
}

/** A form under office light: every box an app asks for before anything happens. */
function Form({ c, on }: { c: LandingCopy; on: boolean }) {
  return (
    <div className="w-full max-w-[25rem] [@media(max-height:780px)]:[zoom:0.76] bg-[#eceef0] p-5 text-[0.875rem] text-[#3c4148] shadow-[0_0_140px_rgb(215_228_240/0.22)] [font-family:Arial,Pretendard_Variable,sans-serif]">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        {c.form.map((label, i) => (
          <div
            key={label}
            className={`transition-[opacity,transform] duration-300 ${i === 0 || i === 7 ? "col-span-2" : ""}`}
            style={{ opacity: on ? 1 : 0, transform: on ? "none" : "translateY(10px)", transitionDelay: on ? `${250 + i * 190}ms` : "0ms" }}
          >
            <p className="mb-1">{label}</p>
            <div className={`flex items-center justify-end border border-[#aeb4bc] bg-white px-2 text-[#8b929b] ${i === 7 ? "h-12" : "h-8"}`}>{[1, 2, 5, 6].includes(i) ? "▾" : ""}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <span className="bg-[#9aa1aa] px-6 py-2 text-white">{c.formSave}</span>
      </div>
    </div>
  );
}

const TONES = ["#c9986b", "#8fa9c4", "#8fae94", "#a99bc4"];
/** The evening as it was planned, then as it went: one subject runs over and the last has nowhere to go. */
function FirstNight({ c, on }: { c: LandingCopy; on: boolean }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(on), on ? 1300 : 700);
    return () => clearTimeout(id);
  }, [on]);
  const H = "calc((100dvh - 30dvh - 11rem) / 5)";
  return (
    <div className="relative w-full max-w-[26rem]" style={{ "--h": H, height: "calc(var(--h) * 4.9)" } as CSSProperties}>
      {c.subjects.map((s, i) => {
        const at = late && i > 0 ? i + 1 : i;
        const lost = late && i === 3;
        return (
          <div
            key={s}
            className="absolute inset-x-0 flex gap-5 transition-[transform,opacity] duration-[1300ms] ease-[var(--ease-glide)]"
            style={{ transform: `translateY(calc(var(--h) * ${at})) ${lost ? "translateX(10%) rotate(5deg)" : ""}`, opacity: on ? (lost ? 0.55 : 1) : 0, transitionDelay: on && !late ? `${i * 130}ms` : lost ? "350ms" : "0ms" }}
          >
            <span className={`figure w-16 text-right text-[1.5rem] leading-none transition-colors duration-700 ${late && i > 0 ? "text-signal" : "text-paper"}`}>{lost ? "" : `${19 + at}:00`}</span>
            <span className="relative w-[3px] origin-top transition-transform duration-[1300ms] ease-[var(--ease-glide)]" style={{ height: "calc(var(--h) - 8px)", background: TONES[i], transform: late && i === 0 ? "scaleY(2.02)" : "none" }} />
            <span className="text-[1.25rem] font-light leading-none">
              {s}
              {i === 0 && <span className={`ml-4 text-signal transition-opacity duration-700 ${late ? "opacity-100" : "opacity-0"}`}>{c.over}</span>}
            </span>
          </div>
        );
      })}
      <div className="absolute inset-x-0 flex items-center gap-5" style={{ top: "calc(var(--h) * 4 - 4px)" }}>
        <span className="h-px flex-1 bg-rule" />
        <span className="text-[0.9375rem] text-mist">{c.nightEnd}</span>
      </div>
    </div>
  );
}

/** What was missed, line under line, and the count of it. */
function Overdue({ c, on }: { c: LandingCopy; on: boolean }) {
  return (
    <div className="relative grid w-full max-w-[34rem] place-items-center">
      <ol className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-[1.0625rem] font-light text-signal">
        {Array.from({ length: 9 }, (_, i) => (
          <li
            key={i}
            className="flex justify-between border-b border-signal/25 py-2 transition-[transform,opacity] duration-[700ms] ease-[var(--ease-glide)]"
            style={{ transform: on ? "none" : "translateY(-18px)", opacity: on ? 0.8 - Math.abs(i - 4) * 0.09 : 0, transitionDelay: on ? `${250 + i * 210}ms` : "0ms" }}
          >
            <span>{c.subjects[(i * 3) % 4]}</span>
            <span className="tabular-nums">{c.unopened.replace("{n}", String(17 - i * 2 + (i > 7 ? 1 : 0)))}</span>
          </li>
        ))}
      </ol>
      <p className="figure relative bg-[radial-gradient(closest-side,#08090a_55%,transparent)] px-16 text-[clamp(8rem,26vw,15rem)] font-extralight leading-none text-signal">
        <Count to={17} on={on} ms={2600} />
      </p>
    </div>
  );
}
