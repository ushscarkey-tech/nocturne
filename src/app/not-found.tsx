"use client";

import { Vestibule } from "@/components/shell/Vestibule";
import { ButtonLink } from "@/components/ui/Button";
import { useI18n } from "@/i18n";

/** Any address the app doesn't have. */
export default function NotFound() {
  const { t } = useI18n();
  return (
    <Vestibule title={t("rail.noStation")}>
      <ButtonLink href="/tonight" variant="primary" className="mt-8 self-start">
        {t("rail.home")}
      </ButtonLink>
    </Vestibule>
  );
}
