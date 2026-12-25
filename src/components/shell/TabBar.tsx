"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useQuickAdd } from "@/components/quickadd/QuickAdd";
import { useI18n } from "@/i18n";

type TabKey = "shell.tonight" | "shell.tasks" | "shell.lines" | "shell.archive";

const STOPS: { href: string; key: TabKey; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/tonight", key: "shell.tonight", icon: "moon", match: (p) => p.startsWith("/tonight") || p.startsWith("/route") || p.startsWith("/service") },
  { href: "/tasks", key: "shell.tasks", icon: "list", match: (p) => p.startsWith("/tasks") },
  { href: "/lines", key: "shell.lines", icon: "flag", match: (p) => p.startsWith("/lines") },
  { href: "/archive", key: "shell.archive", icon: "ticket", match: (p) => p.startsWith("/archive") },
];

/**
 * Phones: a plain tab bar, four places with the way to add work in the middle.
 * Wide screens: the same four down the left edge.
 */
export function TabBar() {
  const { t } = useI18n();
  const pathname = usePathname();
  const show = useQuickAdd((s) => s.show);
  const current = STOPS.findIndex((s) => s.match(pathname));
  const onSettings = pathname.startsWith("/settings");
  const tab = (i: number) => {
    const stop = STOPS[i];
    const active = i === current;
    return (
      <Link
        key={stop.href}
        href={stop.href}
        aria-current={active ? "page" : undefined}
        className={`flex h-14 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-150 ${active ? "text-paper" : "text-haze hover:text-paper-dim"}`}
      >
        <Icon name={stop.icon} size={22} className={active ? "text-lamp" : undefined} />
        {t(stop.key)}
      </Link>
    );
  };

  return (
    <>
      <RailNav current={current} onSettings={onSettings} />
      <nav
        aria-label={t("shell.primaryNav")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-rule-soft bg-night-900 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2">
          {tab(0)}
          {tab(1)}
          <button type="button" onClick={() => show()} aria-label={t("tonight.addTask")} className="mx-auto flex h-11 w-14 items-center justify-center rounded-lg bg-night-700 text-paper transition-colors hover:bg-rule">
            <Icon name="plus" size={22} />
          </button>
          {tab(2)}
          {tab(3)}
        </div>
      </nav>
    </>
  );
}

function RailNav({ current, onSettings }: { current: number; onSettings: boolean }) {
  const { t } = useI18n();
  const row = (on: boolean) =>
    `flex h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium transition-colors duration-150 ${on ? "bg-night-700 text-paper" : "text-mist hover:bg-night-800 hover:text-paper"}`;
  return (
    <nav aria-label={t("shell.primaryNav")} className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-rule-soft bg-night-900 px-4 pb-5 pt-7 lg:flex">
      <Link href="/tonight" className="px-3 text-lg font-extrabold tracking-tight text-paper">
        Nocturne
      </Link>
      <button
        type="button"
        onClick={() => useQuickAdd.getState().show()}
        className="mt-7 flex h-11 items-center gap-3 rounded-lg bg-night-700 px-3 text-[0.9375rem] font-semibold text-paper transition-colors hover:bg-rule"
      >
        <Icon name="plus" size={20} />
        {t("tonight.addTask")}
      </button>
      <ul className="mt-5 space-y-1">
        {STOPS.map((stop, i) => (
          <li key={stop.href}>
            <Link href={stop.href} aria-current={i === current ? "page" : undefined} className={row(i === current)}>
              <Icon name={stop.icon} size={20} className={i === current ? "text-lamp" : undefined} />
              {t(stop.key)}
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex-1" />
      <Link href="/settings" aria-current={onSettings ? "page" : undefined} className={row(onSettings)}>
        <Icon name="settings" size={20} className={onSettings ? "text-lamp" : undefined} />
        {t("shell.settings")}
      </Link>
    </nav>
  );
}
