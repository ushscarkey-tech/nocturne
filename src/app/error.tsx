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
      <h1 className="font-display text-3xl leading-tight text-paper">{t("errors.title")}</h1>
      <p className="mt-4 max-w-sm leading-relaxed text-paper-dim">{t("errors.body")}</p>
      {error.digest && <p className="mt-3 tabular text-[0.8125rem] text-mist">{t("errors.code", { code: error.digest })}</p>}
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
