"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { pressFeel } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";

/** A lacquered panel. */
export function CabPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`lacquer rounded-[6px] ${className}`}>{children}</div>;
}

/** A touch key on black glass: a thin mark in a ring, its name under it. */
export function CabKey({ icon, label, lit = false, className = "", onClick, ...rest }: { icon: IconName; label: string; lit?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`group flex min-w-0 flex-col items-center gap-2 ${className}`}
      onClick={(e) => {
        pressFeel("secondary");
        onClick?.(e);
      }}
      {...rest}
    >
      <span
        className={`grid size-[3.25rem] place-items-center rounded-full border transition-[border-color,background-color,transform,color] duration-200 group-active:scale-95 ${
          lit ? "border-transparent bg-card text-ink" : "border-rule text-paper group-hover:border-lamp"
        }`}
      >
        <Icon name={icon} size={22} />
      </span>
      <span className="max-w-full truncate text-[0.875rem] leading-none text-paper-dim">{label}</span>
    </button>
  );
}

/** One line on a passenger display. Long text moves along; short text stands still. */
export function Led({ text, className = "" }: { text: string; className?: string }) {
  const long = [...text].reduce((a, c) => a + (/[^\x00-\x7f]/.test(c) ? 1 : 0.55), 0) > 24;
  return (
    <div className={`overflow-hidden text-[0.9375rem] text-paper-dim ${className}`}>
      {long ? (
        <div className="motion-safe-only flex w-max animate-[led-loop_var(--t)_linear_infinite] whitespace-nowrap" style={{ "--t": `${10 + [...text].length * 0.4}s` } as React.CSSProperties}>
          <span className="pr-16">{text}</span>
          <span className="pr-16" aria-hidden>
            {text}
          </span>
        </div>
      ) : (
        <p className="truncate">{text}</p>
      )}
    </div>
  );
}
