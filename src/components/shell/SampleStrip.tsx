"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useState } from "react";
import { Confirm } from "@/components/ui/Confirm";
import { hasSample } from "@/core/sample";
import { useI18n } from "@/i18n";
import { markIntroSeen } from "@/lib/intro";
import { leaveSample } from "@/state/session";
import { useStore } from "@/state/store";

/** Along the top of every screen while what you see is example data, with the way out of it. */
export function SampleStrip() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const sample = useStore((s) => s.sample);
  const data = useStore((s) => s.data);
  const mixed = useMemo(() => !sample && !!data && hasSample(data), [sample, data]);
  const [asking, setAsking] = useState(false);
  const on = sample || mixed;

  // The rest of the screen moves down to make room (--strip in globals.css).
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-sample", on);
    return () => document.documentElement.removeAttribute("data-sample");
  }, [on]);

  if (!on) return null;
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 bg-[#d8b988] pt-[env(safe-area-inset-top)] text-ink">
        <div className="mx-auto flex h-11 max-w-[74rem] items-center justify-between gap-3 pl-5 pr-2 text-[0.9375rem] lg:px-10">
          <p role="status" className="min-w-0 truncate">
            {t("shell.sample.on")}
          </p>
          <button type="button" onClick={() => setAsking(true)} className="h-11 shrink-0 px-3 font-medium underline decoration-ink/40 underline-offset-4 hover:decoration-ink">
            {t("shell.sample.end")}
          </button>
        </div>
      </div>
      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title={t("shell.sample.q")}
        body={t(sample ? "shell.sample.body" : "shell.sample.bodyMixed")}
        action={t("shell.sample.erase")}
        onConfirm={async () => {
          setAsking(false);
          // They have looked around: on to setting up, not back to the introduction.
          markIntroSeen();
          if (pathname !== "/tonight") router.replace("/tonight");
          await leaveSample();
        }}
      />
    </>
  );
}
