"use client";

import { useState } from "react";
import { ambience, useAmbienceState } from "@/audio/useAmbience";
import { CARRIAGE_AMBIENCE } from "@/core/journey";
import type { CarriageId } from "@/core/types";
import { useI18n, type MessageKey } from "@/i18n";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { CarriagePicker } from "@/components/rail/CarriagePicker";
import { setCarriage } from "@/state/actions";

const CHANNELS = [
  { key: "train", labelKey: "journey.trainAmbience" },
  { key: "environment", labelKey: "journey.environment" },
  { key: "focus", labelKey: "journey.focusNoise" },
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
        className={`grid size-11 place-items-center rounded-full border border-rule bg-black/35 text-paper transition-colors hover:border-lamp ${enabled ? "" : "[&>svg]:opacity-45"}`}
        aria-label={enabled ? t("journey.soundSettings") : t("journey.soundIsOff")}
      >
        <Icon name="sound" size={20} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("journey.ambience")}>
        <div className="space-y-5">
          <CarriagePicker
            value={carriage}
            onChange={(c) => {
              setCarriage(c);
              if (enabled) void ambience.enable(CARRIAGE_AMBIENCE[c]);
            }}
          />
          <Button
            variant={enabled ? "secondary" : "primary"}
            className="w-full"
            onClick={() => (enabled ? ambience.disable() : void ambience.enable(CARRIAGE_AMBIENCE[carriage]))}
          >
            {enabled ? t("journey.turnSoundOff") : t("journey.turnSoundOn")}
          </Button>
          {[
            { key: "master", labelKey: "journey.volume" } as const,
            { key: "effects", labelKey: "settings.soundEffects" } as const,
            ...CHANNELS,
          ].map((c) => (
            <label key={c.key} className="block">
              <span className="flex items-baseline justify-between">
                <span className="text-[0.9375rem] text-paper">{t(c.labelKey as MessageKey)}</span>
                <span className="figure text-mist">{Math.round(mix[c.key] * 100)}</span>
              </span>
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
