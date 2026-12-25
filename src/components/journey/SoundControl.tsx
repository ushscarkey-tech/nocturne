"use client";

import { useState } from "react";
import { ambience, useAmbienceState } from "@/audio/useAmbience";
import { CARRIAGE_AMBIENCE } from "@/core/journey";
import type { CarriageId } from "@/core/types";
import { useI18n, type MessageKey } from "@/i18n";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";

const CHANNELS = [
  { key: "train", labelKey: "journey.trainAmbience", hintKey: "journey.trainAmbienceHint" },
  { key: "environment", labelKey: "journey.environment", hintKey: "journey.environmentHint" },
  { key: "focus", labelKey: "journey.focusNoise", hintKey: "journey.focusNoiseHint" },
] as const;

/** Sound on/off, the effects level and the three-channel ambient mixer. */
export function SoundControl({ carriage }: { carriage: CarriageId }) {
  const { t } = useI18n();
  const { enabled, mix } = useAmbienceState();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`grid size-11 place-items-center rounded-lg border border-[#3b3f3c] bg-[#0e1216]/90 transition-colors ${enabled ? "text-paper-dim hover:text-paper" : "text-mist hover:text-mist"}`}
        aria-label={enabled ? t("journey.soundSettings") : t("journey.soundIsOff")}
      >
        <Icon name="sound" size={18} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("journey.ambience")} note={t("journey.sound")}>
        <div className="space-y-6">
          <Button
            variant={enabled ? "secondary" : "primary"}
            className="w-full"
            onClick={() => (enabled ? ambience.disable() : void ambience.enable(CARRIAGE_AMBIENCE[carriage]))}
          >
            {enabled ? t("journey.turnSoundOff") : t("journey.turnSoundOn")}
          </Button>
          {[
            { key: "master", labelKey: "journey.volume", hintKey: "" } as const,
            { key: "effects", labelKey: "settings.soundEffects", hintKey: "settings.soundEffectsHint" } as const,
            ...CHANNELS,
          ].map((c) => (
            <label key={c.key} className="block">
              <span className="flex items-baseline justify-between">
                <span className="text-sm text-paper">{t(c.labelKey as MessageKey)}</span>
                <span className="tabular text-[0.8125rem] text-mist">{Math.round(mix[c.key] * 100)}</span>
              </span>
              {c.hintKey && <span className="block text-[0.8125rem] text-mist">{t(c.hintKey as MessageKey)}</span>}
              <input
                type="range"
                className="rail"
                min={0}
                max={1}
                step={0.05}
                value={mix[c.key]}
                onChange={(e) => ambience.setMix({ ...mix, [c.key]: Number(e.target.value) })}
              />
            </label>
          ))}
        </div>
      </Sheet>
    </>
  );
}
