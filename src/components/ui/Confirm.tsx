"use client";

import { useI18n } from "@/i18n";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

export function Confirm({ open, onClose, title, body, action, busy, onConfirm }: { open: boolean; onClose: () => void; title: string; body: string; action: string; busy?: boolean; onConfirm: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="leading-relaxed text-paper-dim">
        {body} {t("settings.cantUndo")}
      </p>
      <div className="mt-8 flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" disabled={busy} onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Sheet>
  );
}
