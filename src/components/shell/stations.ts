import type { IconName } from "@/components/ui/Icon";
import type { MessageKey } from "@/i18n";

/** The five stops of the app, in line order. Travelling between them has a direction. */
export interface AppStation {
  href: string;
  key: MessageKey;
  icon: IconName;
  place: "window" | "tasks" | "goals" | "archive" | "account";
  match: (p: string) => boolean;
}

export const STATIONS: AppStation[] = [
  { href: "/tonight", key: "shell.tonight", icon: "window", place: "window", match: (p) => p.startsWith("/tonight") || p.startsWith("/route") },
  { href: "/tasks", key: "shell.tasks", icon: "counter", place: "tasks", match: (p) => p.startsWith("/tasks") },
  { href: "/lines", key: "shell.lines", icon: "map", place: "goals", match: (p) => p.startsWith("/lines") },
  { href: "/archive", key: "shell.archive", icon: "stamp", place: "archive", match: (p) => p.startsWith("/archive") },
  { href: "/settings", key: "shell.account", icon: "pass", place: "account", match: (p) => p.startsWith("/settings") || p.startsWith("/service") },
];

export const stationAt = (pathname: string) => STATIONS.findIndex((s) => s.match(pathname));
