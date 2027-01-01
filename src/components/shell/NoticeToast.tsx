"use client";

import { useEffect } from "react";
import { isRouteChange } from "@/components/journey/SignalChange";
import { useI18n } from "@/i18n";
import { clearUndo, undoLast } from "@/state/actions";
import { useStore } from "@/state/store";
import { sfx } from "@/audio/sfx";

const UNDO_MS = 7000;

/**
 * Announcements, and the way back from a task just finished or deleted.
 */
export function NoticeToast({ placement = "tabs" }: { placement?: "tabs" | "immersive" }) {
  const { t, tm } = useI18n();
  const stored = useStore((s) => s.notice);
  const dismiss = useStore((s) => s.dismissNotice);
  const undo = useStore((s) => s.undo);
  // On the train, route changes have a board of their own (SignalChange).
  const notice = placement === "immersive" && isRouteChange(stored) ? null : stored;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, notice.tone === "error" ? 12_000 : 7_000);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => clearUndo(), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const lines = notice ? (notice.messages ? notice.messages.map(tm) : notice.lines) : [];
  const text = undo
    ? t(undo.kind === "complete" ? "rail.undone.complete" : "rail.undone.delete", { title: undo.title })
    : notice
      ? [notice.headlineKey && lines.length ? "" : notice.headlineKey ? tm({ key: notice.headlineKey }) : notice.headline, ...lines].filter(Boolean).join(" ")
      : "";

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 ${
        placement === "tabs" ? "top-[calc(var(--strip)+max(0.75rem,env(safe-area-inset-top)))] lg:top-[calc(5rem+var(--strip))]" : "top-[calc(var(--strip)+max(4rem,env(safe-area-inset-top)+3.5rem))]"
      }`}
    >
      {text && (
        <div
          key={undo ? undo.at : notice!.id}
          role="status"
          className="lacquer pointer-events-auto flex w-full max-w-md animate-[hang_700ms_var(--ease-glide)_both] items-stretch rounded-[4px]"
        >
          <button type="button" onClick={undo ? clearUndo : dismiss} aria-label={t("shell.dismiss")} className={`min-w-0 flex-1 px-4 py-3.5 text-left text-[0.9375rem] leading-snug ${notice?.tone === "error" && !undo ? "text-signal" : "text-paper"}`}>
            {text}
          </button>
          {undo && (
            <button
              type="button"
              onClick={() => {
                sfx.play("flip", { volume: 0.6 });
                undoLast();
              }}
              className="shrink-0 border-l border-rule-soft px-4 text-[0.9375rem] text-lamp hover:text-paper"
            >
              {t("rail.undo")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
