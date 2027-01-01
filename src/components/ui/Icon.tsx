import type { SVGProps } from "react";

export type IconName =
  | "window"
  | "counter"
  | "map"
  | "stamp"
  | "pass"
  | "moon"
  | "list"
  | "line"
  | "ticket"
  | "lock"
  | "unlock"
  | "plus"
  | "close"
  | "chevron"
  | "back"
  | "grip"
  | "clock"
  | "play"
  | "pause"
  | "skip"
  | "sound"
  | "settings"
  | "check"
  | "spark"
  | "dots"
  | "arrow"
  | "flag"
  | "search"
  | "undo"
  | "leave"
  | "tired"
  | "more";

/** One thin line each, as engraved on a switch plate. */
const LINE: Record<IconName, string> = {
  window: "M6 3.500h12a2.500 2.500 0 0 1 2.500 2.500v12a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 1 3.500 18V6A2.500 2.500 0 0 1 6 3.500ZM3.500 15.500l5-4.500 4 3 3-2 5 3.500",
  counter: "M3.500 6h17v4a2 2 0 0 0 0 4v4h-17v-4a2 2 0 0 0 0-4ZM15 6v12",
  ticket: "M3.500 6h17v4a2 2 0 0 0 0 4v4h-17v-4a2 2 0 0 0 0-4ZM15 6v12",
  map: "M6 8v4.500a4 4 0 0 0 4 4h5.500M6 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17.500 18.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  stamp: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17ZM3.800 10h16.400M3.800 14h16.400",
  pass: "M5 5h14a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 19 19H5a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 5 5ZM13 10h4M13 14h4M9 11.500A1.700 1.700 0 1 0 9 8a1.700 1.700 0 0 0 0 3.500ZM6 15.500c.3-1.500 1.400-2.300 3-2.300s2.700.8 3 2.300",
  flag: "M6 21V4h11l-2.500 4L17 12H6",
  play: "M8 5.500v13l10.500-6.500Z",
  pause: "M9 5.500v13M15 5.500v13",
  skip: "M6 5.500v13l9-6.500ZM18 5.500v13",
  sound: "M4 10v4h3.500l4.500 4V6l-4.500 4ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11",
  lock: "M6.500 11h11v8.500h-11ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  unlock: "M6.500 11h11v8.500h-11ZM8.500 11V8a3.500 3.500 0 0 1 6.800-1.200",
  moon: "M19.500 14.500A8 8 0 1 1 9.500 4.500a6.500 6.500 0 0 0 10 10Z",
  settings: "M4 8h9M17 8h3M4 16h3M11 16h9M15 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM9 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  tired: "M4 9c1.800 2 4.200 2 6 0M14 9c1.800 2 4.200 2 6 0M9 16.500c2-1.300 4-1.300 6 0",
  leave: "M13 4.500H5.500v15H13M10 12h10M16.500 8.500 20 12l-3.500 3.500",
  dots: "M5.500 12h.01M12 12h.01M18.500 12h.01",
  grip: "M5 9.500h14M5 14.500h14",
  more: "M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17ZM12 8v8M8 12h8",
  list: "M4 7h16M4 12h16M4 17h10",
  line: "M5 4v16M5 8h10M5 16h14",
  plus: "M12 4.500v15M4.500 12h15",
  close: "M6 6l12 12M18 6 6 18",
  chevron: "m9.500 6 6 6-6 6",
  back: "m14.500 6-6 6 6 6",
  clock: "M12 7v5l3.500 2M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0Z",
  check: "m5 12.500 4.500 4.500L19 7.500",
  spark: "M12 4v5M12 15v5M4 12h5M15 12h5",
  arrow: "M4 12h15.500M14.500 7l5 5-5 5",
  search: "M16.500 10.500a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM15 15l5 5",
  undo: "M8.500 6 4.500 10l4 4M5 10h9a5 5 0 0 1 0 10h-4",
};

export function Icon({ name, size = 20, strokeWidth = 1.3, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...rest}>
      <path d={LINE[name]} fill="none" stroke="currentColor" strokeWidth={name === "dots" ? 2.4 : strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
