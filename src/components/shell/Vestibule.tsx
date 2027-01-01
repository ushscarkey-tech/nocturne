import type { ReactNode } from "react";
import { PassingLine } from "@/components/rail/StationHeader";
import { Place } from "./MainFrame";

/** Where you wait before the train: one narrow column in the dark. */
export function Vestibule({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <>
      <Place name="account" />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6 py-14">
        <p className="animate-[lit_1200ms_var(--ease-glide)_both] font-sign text-[0.9375rem] font-light tracking-[0.34em] text-paper-dim">NOCTURNE</p>
        <PassingLine className="mt-5" />
        {title && <h1 className="mt-7 animate-[lit_900ms_var(--ease-glide)_120ms_both] font-display text-[1.875rem] leading-tight">{title}</h1>}
        {children}
      </main>
    </>
  );
}
