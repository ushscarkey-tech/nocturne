"use client";

import type { ReactNode } from "react";
import { STATIONS } from "@/components/shell/stations";
import { useI18n } from "@/i18n";

/** The name of the place, and a train's light going by under it. */
export function StationHeader({ at, children }: { at: number; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <header className="mb-8 lg:mb-10">
      <div className="flex min-h-12 items-end justify-between gap-5">
        <h1 className="animate-[lit_900ms_var(--ease-glide)_both] font-display text-[2.5rem] !font-extralight leading-none lg:text-[3.25rem]">{t(STATIONS[at].key)}</h1>
        {children}
      </div>
      <PassingLine className="mt-5" />
    </header>
  );
}

/** A hairline, drawn in, with one pass of light along it. */
export function PassingLine({ className = "" }: { className?: string }) {
  return (
    <span className={`relative block h-px overflow-visible ${className}`} aria-hidden>
      <span className="absolute inset-0 origin-left animate-[rule-in_1100ms_var(--ease-glide)_both] bg-rule" />
      <span className="absolute inset-0 overflow-hidden">
        <span className="motion-safe-only absolute inset-y-0 w-1/4 animate-[pass-by_1700ms_cubic-bezier(.5,0,.3,1)_300ms_both] bg-[linear-gradient(90deg,transparent,#fff0d2)]" />
      </span>
    </span>
  );
}
