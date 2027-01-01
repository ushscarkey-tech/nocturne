"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
import { useI18n } from "@/i18n";

/**
 * A lacquered panel drawn up from the table's edge.
 * Built on <dialog>: Escape and a press outside put it away.
 */
export function Sheet({
  open,
  onClose,
  title,
  note,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** What the form is about (a task's name, a date). */
  note?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      className={`m-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-visible bg-transparent p-0 sm:m-auto ${wide ? "sm:max-w-2xl" : "sm:max-w-[30rem]"}`}
    >
      {open && (
        <div className="animate-[draw-up_420ms_var(--ease-glide)_both]">
          <div className="relative max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-[14px] bg-[#111214] bg-[linear-gradient(176deg,rgb(255_240_214/0.06),transparent_38%)] shadow-[inset_0_1px_0_rgb(216_185_136/0.5),0_-30px_80px_rgb(0_0_0/0.7)] sm:rounded-[6px] sm:shadow-[inset_0_0_0_1px_rgb(216_185_136/0.28),0_40px_100px_rgb(0_0_0/0.8)]">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-[linear-gradient(#131416_78%,transparent)] px-6 pb-5 pt-7 sm:px-9 sm:pt-8">
              <div className="min-w-0">
                <h2 className="font-display text-[1.625rem] leading-tight">{title}</h2>
                {note && <p className="mt-1 truncate text-[0.9375rem] text-mist">{note}</p>}
              </div>
              <button type="button" onClick={onClose} className="-mr-3 -mt-1.5 grid size-11 shrink-0 place-items-center text-mist transition-colors hover:text-paper" aria-label={t("shell.close")}>
                <Icon name="close" size={22} />
              </button>
            </div>
            <div className="px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:px-9 sm:pb-9">{children}</div>
          </div>
        </div>
      )}
    </dialog>
  );
}
