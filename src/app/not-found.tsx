"use client";

import { ButtonLink } from "@/components/ui/Button";
import { useI18n } from "@/i18n";

/** Any address the app doesn't have. */
export default function NotFound() {
  const { t } = useI18n();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center animate-fade">
      <h1 className="font-display text-3xl leading-tight text-paper">{t("errors.notFoundTitle")}</h1>
      <p className="mt-4 max-w-sm leading-relaxed text-paper-dim">{t("errors.notFoundBody")}</p>
      <div className="mt-9">
        <ButtonLink href="/tonight" variant="primary">
          {t("errors.backToTonight")}
        </ButtonLink>
      </div>
    </main>
  );
}
