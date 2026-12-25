"use client";

import { parseScope, type ScopeItem } from "@/core/goal";
import { MinutesInput } from "@/components/ui/controls";
import { useI18n } from "@/i18n";

/** A list of what has to be done, typed or pasted, and how long an unmarked line takes. */
export function ScopeField({
  text,
  onText,
  each,
  onEach,
  items,
  autoFocus = false,
}: {
  text: string;
  onText: (v: string) => void;
  each: number;
  onEach: (v: number) => void;
  items: ScopeItem[];
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  // Only ask about lines without a time when there are some.
  const unmarked = text.trim() !== "" && parseScope(text, -1).some((i) => i.minutes === -1);
  return (
    <div>
      <textarea
        className="field min-h-36 resize-y leading-relaxed"
        value={text}
        onChange={(e) => onText(e.target.value)}
        placeholder={t("goal.scopePlaceholder")}
        aria-label={t("goal.scopeQ")}
        autoFocus={autoFocus}
      />
      <p className="mt-2 text-sm text-mist">{t("goal.scopeHint")}</p>
      {unmarked && (
        <div className="mt-4 flex items-center justify-between gap-4">
          <span className="text-[0.9375rem] text-paper-dim">{t("goal.each")}</span>
          <MinutesInput value={each} onChange={onEach} step={15} min={15} max={600} label={t("goal.each")} />
        </div>
      )}
      {items.length > 0 && (
        <p className="mt-4 text-[0.9375rem] font-medium text-paper">{t("goal.count", { n: items.length, min: items.reduce((a, i) => a + i.minutes, 0) })}</p>
      )}
    </div>
  );
}
