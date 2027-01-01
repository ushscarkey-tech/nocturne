"use client";

import { useState, type FormEvent } from "react";
import type { Task } from "@/core/types";
import { Punch } from "@/components/rail/Punch";
import { Icon } from "@/components/ui/Icon";
import { useI18n } from "@/i18n";
import { addStep, removeStep, renameStep, toggleStep } from "@/state/actions";

/** A task's checklist, as the intermediate stops on its way. */
export function Steps({ task, color }: { task: Task; color: string }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const steps = task.steps ?? [];
  const locked = task.status === "done" || task.status === "archived";
  if (locked && steps.length === 0) return null;

  function add(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    addStep(task.id, text.trim());
    setText("");
  }

  return (
    <section aria-label={t("rail.steps")}>
      <h2 className="text-base text-lamp">{t("rail.steps")}</h2>
      <ul className="relative mt-1">
        {steps.length > 0 && <span className="absolute bottom-6 left-[23.5px] top-6 w-px opacity-50" style={{ background: color }} aria-hidden />}
        {steps.map((s) => (
          <li key={s.id} className="group relative flex min-h-12 animate-[deal_320ms_var(--ease-glide)_both] items-center gap-1">
            <span className="relative grid place-items-center">
              <span className="absolute size-[22px] rounded-full bg-[#111214]" aria-hidden />
              <Punch done={s.done} onPunch={() => toggleStep(task.id, s.id)} label={t("tasks.mark", { task: s.title })} color={color} />
            </span>
            <input
              defaultValue={s.title}
              aria-label={s.title}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== s.title) renameStep(task.id, s.id, v);
                else e.target.value = s.title;
              }}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              className={`min-h-11 min-w-0 flex-1 rounded-[3px] bg-transparent px-1 text-[1.0625rem] focus:outline-none ${s.done ? "text-mist line-through" : ""}`}
            />
            <button type="button" onClick={() => removeStep(task.id, s.id)} aria-label={`${t("common.delete")} ${s.title}`} className="grid size-11 place-items-center text-haze hover:text-lamp">
              <Icon name="close" size={14} />
            </button>
          </li>
        ))}
      </ul>
      {!locked && (
        <form onSubmit={add} className="flex items-center gap-1">
          <span className="grid size-12 shrink-0 place-items-center text-lamp" aria-hidden>
            <Icon name="plus" size={18} />
          </span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("rail.addStep")} aria-label={t("rail.addStep")} enterKeyHint="done" className="min-h-12 w-full border-b border-rule bg-transparent px-1 text-[1.0625rem] placeholder:text-haze focus:border-rail focus:outline-none" />
        </form>
      )}
    </section>
  );
}
