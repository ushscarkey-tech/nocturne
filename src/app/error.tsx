"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useI18n } from "@/i18n";

/**
 * A screen that failed to render. Route groups re-export this, so inside the
 * app it keeps the tab bar and only the page area shows the fault.
 */
export default function ErrorScreen({ error }: { error: Error & { digest?: string }; retry: () => void }) {
  const { t } = useI18n();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex min-h-[70dvh] flex-col items-center justify-center px-6 py-16 text-center animate-fade">
      <span className="h-1.5 w-1.5 animate-breathe rounded-full bg-signal" aria-hidden />
      <p className="eyebrow mt-6">{t("errors.eyebrow")}</p>
      <h1 className="mt-3 font-display text-4xl leading-tight text-paper">{t("errors.title")}</h1>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-mist">{t("errors.body")}</p>
      {error.digest && <p className="mt-3 font-mono text-[0.6875rem] tracking-[0.08em] text-haze">{t("errors.code", { code: error.digest })}</p>}
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <Button variant="primary" onClick={() => window.location.reload()}>
          {t("errors.reload")}
        </Button>
        <ButtonLink href="/tonight" variant="secondary">
          {t("errors.backToTonight")}
        </ButtonLink>
      </div>
    </div>
  );
}
