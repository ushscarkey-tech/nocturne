"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { sfx } from "@/audio/sfx";
import { Icon } from "@/components/ui/Icon";
import { useQuickAdd } from "@/components/quickadd/QuickAdd";
import { useI18n } from "@/i18n";
import { haptic } from "@/lib/haptics";
import { STATIONS, stationAt } from "./stations";

const STOP = 100 / STATIONS.length;

/**
 * Five stops on one hairline, and the light of a train at the one you are
 * in. Along the foot of the screen on phones, across the top on wide ones.
 */
export function TabBar() {
  const { t } = useI18n();
  const pathname = usePathname();
  const show = useQuickAdd((s) => s.show);
  const at = Math.max(0, stationAt(pathname));
  const canAdd = at === 1 || at === 2;

  // N issues a new ticket from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "n" && e.key !== "N" && e.key !== "ㅜ") return;
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if ((e.target as HTMLElement).closest("input,textarea,select,[contenteditable]")) return;
      e.preventDefault();
      show();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show]);

  return (
    <>
      <nav
        aria-label={t("shell.primaryNav")}
        className="tabbar fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(transparent,rgb(8_9_10/0.94)_26%)] pb-[env(safe-area-inset-bottom)] pt-3 lg:bottom-auto lg:top-[var(--strip)] lg:bg-[linear-gradient(rgb(8_9_10/0.92)_45%,transparent)] lg:pb-6 lg:pt-0"
      >
        <div className="mx-auto flex max-w-[74rem] items-center lg:h-16 lg:px-10">
          <Link href="/tonight" className="hidden font-sign text-[1.0625rem] font-light tracking-[0.3em] text-paper lg:block">
            NOCTURNE
          </Link>
          <div className="relative mx-auto h-[3.75rem] w-full max-w-xl lg:mr-0 lg:max-w-[32rem]">
            <span className="absolute inset-x-[10%] top-0 h-px bg-rule-soft lg:bottom-3 lg:top-auto" aria-hidden />
            <span
              className="absolute top-0 h-px w-[12%] -translate-x-1/2 bg-[#ffe2b0] shadow-[0_0_14px_2px_rgb(255_206_136/0.6)] transition-[left] duration-700 ease-[cubic-bezier(.6,0,.2,1)] lg:bottom-3 lg:top-auto"
              style={{ left: `${at * STOP + STOP / 2}%` }}
              aria-hidden
            />
            <ul className="absolute inset-0 grid grid-cols-5">
              {STATIONS.map((s, i) => {
                const on = i === at;
                return (
                  <li key={s.href}>
                    <Link
                      href={s.href}
                      aria-current={on ? "page" : undefined}
                      onClick={() => {
                        if (on) return;
                        haptic("press");
                        sfx.play("key", { volume: 0.3 });
                      }}
                      className={`grid h-full place-items-center whitespace-nowrap text-[0.9375rem] max-[359px]:text-[0.875rem] max-[359px]:tracking-[-0.06em] transition-colors duration-500 ${on ? "text-paper" : "text-mist hover:text-paper"}`}
                    >
                      {t(s.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </nav>
      {canAdd && (
        <button
          type="button"
          onClick={() => {
            haptic("press");
            sfx.play("clunk", { volume: 0.5 });
            show();
          }}
          aria-label={t("tonight.addTask")}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-14 place-items-center rounded-full bg-card text-ink shadow-[0_14px_30px_-6px_rgb(0_0_0/0.9)] transition-transform duration-200 hover:scale-105 active:scale-95 lg:bottom-10 lg:right-10"
        >
          <Icon name="plus" size={24} />
        </button>
      )}
    </>
  );
}
