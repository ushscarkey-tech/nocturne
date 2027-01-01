"use client";

import { useEffect, useState } from "react";

/** Typing the scope, and the days filling with it. `parts` are [weekday, work]; the last is the exam. */
export function ScopeDemo({ playing, lines, parts, end }: { playing: boolean; lines: readonly string[]; parts: readonly (readonly [string, string])[]; end: string }) {
  const text = lines.join("\n");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!playing) {
      const id = setTimeout(() => setN(0), 500);
      return () => clearTimeout(id);
    }
    const id = setInterval(() => setN((x) => (x < text.length ? x + 1 : x)), 62);
    return () => clearInterval(id);
  }, [playing, text]);
  const done = n >= text.length && playing;
  return (
    <div aria-hidden>
      <div className="min-h-[6.25rem] border-b border-lamp">
        <p className="whitespace-pre-line text-[1.25rem] font-light leading-[1.6]">
          {text.slice(0, n)}
          <span className="ml-px inline-block h-[1.1em] w-px animate-[breathe_1s_steps(2)_infinite] bg-lamp align-[-0.15em]" />
        </p>
      </div>
      <ol className="relative mt-5">
        <span className="absolute bottom-5 left-[4px] top-5 w-px origin-top bg-lamp transition-transform duration-[1500ms] ease-[var(--ease-glide)]" style={{ transform: `scaleY(${done ? 1 : 0})` }} />
        {parts.map(([day, work], i) => {
          const last = i === parts.length - 1;
          return (
            <li key={i} className="grid h-11 grid-cols-[9px_2.75rem_1fr] items-center gap-3 transition-[opacity,transform] duration-[700ms] ease-[var(--ease-glide)]" style={{ opacity: done ? 1 : 0, transform: done ? "none" : "translateY(-14px)", transitionDelay: done ? `${i * 190}ms` : "0ms" }}>
              {last ? <span className="h-[3px] w-[9px] rounded-full bg-[#ffe9c2] shadow-[0_0_12px_2px_rgb(255_206_136/0.7)]" /> : <span className="size-[9px] rounded-full border border-lamp bg-night-900" />}
              <span className="text-mist">{day}</span>
              <span className={`text-[1.125rem] font-light ${last ? "text-lamp" : ""}`}>{work}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[1.5rem] font-extralight text-lamp transition-opacity duration-1000" style={{ opacity: done ? 1 : 0, transitionDelay: done ? "1500ms" : "0ms" }}>
        {end}
      </p>
    </div>
  );
}
